import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('AccountGroupController (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  async function authenticate(name: string, email: string): Promise<string> {
    await request(app.getHttpServer()).post('/users').send({ name, email, password: '12345678' })

    const session = await request(app.getHttpServer()).post('/sessions').send({ email, password: '12345678' })

    return session.body.accessToken
  }

  async function resetUsers(): Promise<void> {
    await cleanDatabase(app)

    accessToken = await authenticate('Ana', 'ana@example.com')
    otherAccessToken = await authenticate('Bia', 'bia@example.com')
  }

  async function createAccountGroup(name: string): Promise<string> {
    const response = await request(app.getHttpServer()).post('/account-groups').set('authorization', `Bearer ${accessToken}`).send({ name })

    return response.body.accountGroup.id
  }

  async function createAccountIn(groupId: string, name: string): Promise<void> {
    await request(app.getHttpServer())
      .post('/accounts')
      .set('authorization', `Bearer ${accessToken}`)
      .send({ groupId, name, icon: 'bank', color: '#8a05be' })
      .expect(201)
  }

  describe('Create account group', () => {
    beforeAll(resetUsers)

    it('POST /account-groups cria o grupo do tipo "Padrão" quando o tipo é omitido', async () => {
      const response = await request(app.getHttpServer()).post('/account-groups').set('authorization', `Bearer ${accessToken}`).send({ name: 'Bancos' })

      expect(response.statusCode).toBe(201)
      expect(response.body.accountGroup).toMatchObject({ id: expect.any(String), name: 'Bancos', type: 'default' })
    })

    it('POST /account-groups responde 409 para nome repetido sem distinguir maiúsculas no mesmo usuário', async () => {
      await request(app.getHttpServer()).post('/account-groups').set('authorization', `Bearer ${accessToken}`).send({ name: 'Carteiras' })

      const response = await request(app.getHttpServer()).post('/account-groups').set('authorization', `Bearer ${accessToken}`).send({ name: 'carteiras' })

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('ACCOUNT_GROUP_NAME_ALREADY_IN_USE')
    })

    it('POST /account-groups aceita o mesmo nome em outro usuário', async () => {
      await request(app.getHttpServer()).post('/account-groups').set('authorization', `Bearer ${accessToken}`).send({ name: 'Poupanças' })

      const response = await request(app.getHttpServer()).post('/account-groups').set('authorization', `Bearer ${otherAccessToken}`).send({ name: 'Poupanças' })

      expect(response.statusCode).toBe(201)
    })

    it('POST /account-groups responde 422 para tipo fora de "default" e "credit_card"', async () => {
      const response = await request(app.getHttpServer())
        .post('/account-groups')
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: 'Corretoras', type: 'investment' })

      expect(response.statusCode).toBe(422)
    })
  })

  describe('List account groups', () => {
    beforeAll(resetUsers)

    it('GET /account-groups lista só os grupos do usuário do token', async () => {
      await request(app.getHttpServer()).post('/account-groups').set('authorization', `Bearer ${accessToken}`).send({ name: 'Bancos' })
      await request(app.getHttpServer()).post('/account-groups').set('authorization', `Bearer ${otherAccessToken}`).send({ name: 'Corretoras' })

      const response = await request(app.getHttpServer()).get('/account-groups').set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.accountGroups).toEqual([expect.objectContaining({ name: 'Bancos', type: 'default' })])
    })
  })

  describe('Get account group', () => {
    beforeAll(resetUsers)

    it('GET /account-groups/:accountGroupId devolve o grupo do usuário do token', async () => {
      const accountGroupId = await createAccountGroup('Bancos')

      const response = await request(app.getHttpServer()).get(`/account-groups/${accountGroupId}`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.accountGroup).toMatchObject({ id: accountGroupId, name: 'Bancos' })
    })

    it('GET /account-groups/:accountGroupId responde 404 para o grupo de outro usuário', async () => {
      const accountGroupId = await createAccountGroup('Corretoras')

      const response = await request(app.getHttpServer()).get(`/account-groups/${accountGroupId}`).set('authorization', `Bearer ${otherAccessToken}`)

      expect(response.statusCode).toBe(404)
    })

    it('GET /account-groups/:accountGroupId responde 422 para id que não é UUID', async () => {
      const response = await request(app.getHttpServer()).get('/account-groups/nao-e-uuid').set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Update account group', () => {
    beforeAll(resetUsers)

    it('PATCH /account-groups/:accountGroupId grava o nome e o tipo', async () => {
      const accountGroupId = await createAccountGroup('Bancos')

      const response = await request(app.getHttpServer())
        .patch(`/account-groups/${accountGroupId}`)
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: 'Cartões', type: 'credit_card' })

      const accountGroup = await request(app.getHttpServer()).get(`/account-groups/${accountGroupId}`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(accountGroup.body.accountGroup).toMatchObject({ name: 'Cartões', type: 'credit_card' })
    })

    it('PATCH /account-groups/:accountGroupId responde 409 para o nome de outro grupo do usuário', async () => {
      await createAccountGroup('Investimentos')
      const accountGroupId = await createAccountGroup('Reservas')

      const response = await request(app.getHttpServer())
        .patch(`/account-groups/${accountGroupId}`)
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: 'INVESTIMENTOS' })

      expect(response.statusCode).toBe(409)
    })

    it('PATCH /account-groups/:accountGroupId responde 409 para a troca de tipo do grupo com contas', async () => {
      const accountGroupId = await createAccountGroup('Corretoras')

      await createAccountIn(accountGroupId, 'Nubank')

      const response = await request(app.getHttpServer())
        .patch(`/account-groups/${accountGroupId}`)
        .set('authorization', `Bearer ${accessToken}`)
        .send({ type: 'credit_card' })

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('ACCOUNT_GROUP_HAS_ACCOUNTS')
    })

    it('PATCH /account-groups/:accountGroupId responde 404 para o grupo de outro usuário', async () => {
      const accountGroupId = await createAccountGroup('Carteiras')

      const response = await request(app.getHttpServer())
        .patch(`/account-groups/${accountGroupId}`)
        .set('authorization', `Bearer ${otherAccessToken}`)
        .send({ name: 'Invadido' })

      expect(response.statusCode).toBe(404)
    })

    it('PATCH /account-groups/:accountGroupId responde 422 para nome vazio', async () => {
      const accountGroupId = await createAccountGroup('Poupanças')

      const response = await request(app.getHttpServer())
        .patch(`/account-groups/${accountGroupId}`)
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: '  ' })

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Delete account group', () => {
    beforeAll(resetUsers)

    it('DELETE /account-groups/:accountGroupId remove o grupo do usuário do token', async () => {
      const accountGroupId = await createAccountGroup('Bancos')

      const response = await request(app.getHttpServer()).delete(`/account-groups/${accountGroupId}`).set('authorization', `Bearer ${accessToken}`)

      const accountGroup = await request(app.getHttpServer()).get(`/account-groups/${accountGroupId}`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(accountGroup.statusCode).toBe(404)
    })

    it('DELETE /account-groups/:accountGroupId responde 409 para o grupo com contas', async () => {
      const accountGroupId = await createAccountGroup('Carteiras')

      await createAccountIn(accountGroupId, 'Nubank')

      const response = await request(app.getHttpServer()).delete(`/account-groups/${accountGroupId}`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('ACCOUNT_GROUP_HAS_ACCOUNTS')
    })

    it('DELETE /account-groups/:accountGroupId responde 404 para o grupo de outro usuário', async () => {
      const accountGroupId = await createAccountGroup('Corretoras')

      const response = await request(app.getHttpServer()).delete(`/account-groups/${accountGroupId}`).set('authorization', `Bearer ${otherAccessToken}`)

      expect(response.statusCode).toBe(404)
    })
  })
})
