import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('Refresh session (e2e)', () => {
  let app: INestApplication<App>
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

    refreshToken = session.body.refreshToken
  })

  afterAll(async () => {
    await app.close()
  })

  it('POST /sessions/refresh emite um novo par sem credencial', async () => {
    const response = await request(app.getHttpServer()).post('/sessions/refresh').send({ refreshToken })

    expect(response.statusCode).toBe(200)
    expect(response.body.accessToken).toEqual(expect.any(String))
    expect(response.body.refreshToken).not.toBe(refreshToken)
  })

  it('POST /sessions/refresh responde 401 ao token já usado', async () => {
    const response = await request(app.getHttpServer()).post('/sessions/refresh').send({ refreshToken })

    expect(response.statusCode).toBe(401)
    expect(response.body.code).toBe('INVALID_REFRESH_TOKEN')
  })
})
