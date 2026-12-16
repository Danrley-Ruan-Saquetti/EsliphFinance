import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

async function authenticate(app: INestApplication<App>, email: string): Promise<string> {
  await request(app.getHttpServer()).post('/users').send({ name: 'Ana', email, password: '12345678' })

  const session = await request(app.getHttpServer()).post('/sessions').send({ email, password: '12345678' })

  return session.body.accessToken
}

describe('Get account group (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.init()
    await cleanDatabase(app)

    accessToken = await authenticate(app, 'ana@example.com')
    otherAccessToken = await authenticate(app, 'bia@example.com')
  })

  afterAll(async () => {
    await app.close()
  })

  async function createAccountGroup(name: string): Promise<string> {
    const response = await request(app.getHttpServer()).post('/account-groups').set('authorization', `Bearer ${accessToken}`).send({ name })

    return response.body.accountGroup.id
  }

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
