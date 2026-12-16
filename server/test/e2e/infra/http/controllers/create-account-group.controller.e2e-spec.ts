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

describe('Create account group (e2e)', () => {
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
