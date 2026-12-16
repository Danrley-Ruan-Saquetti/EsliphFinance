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

describe('List account groups (e2e)', () => {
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

  it('GET /account-groups lista só os grupos do usuário do token', async () => {
    await request(app.getHttpServer()).post('/account-groups').set('authorization', `Bearer ${accessToken}`).send({ name: 'Bancos' })
    await request(app.getHttpServer()).post('/account-groups').set('authorization', `Bearer ${otherAccessToken}`).send({ name: 'Corretoras' })

    const response = await request(app.getHttpServer()).get('/account-groups').set('authorization', `Bearer ${accessToken}`)

    expect(response.statusCode).toBe(200)
    expect(response.body.accountGroups).toEqual([expect.objectContaining({ name: 'Bancos', type: 'default' })])
  })
})
