import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('End session (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let refreshToken: string

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.init()
    await cleanDatabase(app)
    await request(app.getHttpServer()).post('/users').send({ name: 'Ana', email: 'ana@example.com', password: '12345678' })

    const session = await request(app.getHttpServer()).post('/sessions').send({ email: 'ana@example.com', password: '12345678' })

    accessToken = session.body.accessToken
    refreshToken = session.body.refreshToken
  })

  afterAll(async () => {
    await app.close()
  })

  it('POST /sessions/logout exige o token de acesso', async () => {
    const response = await request(app.getHttpServer()).post('/sessions/logout').send({ refreshToken })

    expect(response.statusCode).toBe(401)
  })

  it('POST /sessions/logout encerra a sessão, e o token de renovação deixa de renovar', async () => {
    const logout = await request(app.getHttpServer()).post('/sessions/logout').set('authorization', `Bearer ${accessToken}`).send({ refreshToken })
    const refresh = await request(app.getHttpServer()).post('/sessions/refresh').send({ refreshToken })

    expect(logout.statusCode).toBe(204)
    expect(refresh.statusCode).toBe(401)
  })
})
