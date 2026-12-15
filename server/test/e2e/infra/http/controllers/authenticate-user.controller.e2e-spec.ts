import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { refreshTokens } from '@infra/database/drizzle/schemas'
import { EnvService } from '@infra/env/env.service'
import { cleanDatabase } from '@tests/database/clean-database'
import { makeEnvService } from '@tests/factories/make-env-service'

describe('Authenticate user (e2e)', () => {
  let app: INestApplication<App>

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.init()
    await cleanDatabase(app)
    await request(app.getHttpServer()).post('/users').send({ name: 'Ana', email: 'ana@example.com', password: '12345678' })
  })

  afterAll(async () => {
    await app.close()
  })

  it('POST /sessions emite o par de tokens e guarda só o hash do token de renovação', async () => {
    const response = await request(app.getHttpServer()).post('/sessions').send({ email: 'ana@example.com', password: '12345678' })

    const [record] = await app.get(DrizzleService).db.select().from(refreshTokens)

    expect(response.statusCode).toBe(200)
    expect(response.body.accessToken).toEqual(expect.any(String))
    expect(response.body.refreshToken).toEqual(expect.any(String))
    expect(record.tokenHash).not.toBe(response.body.refreshToken)
  })

  it('POST /sessions responde o mesmo 401 para e-mail inexistente e senha errada', async () => {
    const unknownEmail = await request(app.getHttpServer()).post('/sessions').send({ email: 'bia@example.com', password: '12345678' })
    const wrongPassword = await request(app.getHttpServer()).post('/sessions').send({ email: 'ana@example.com', password: 'senha-errada' })

    expect(unknownEmail.statusCode).toBe(401)
    expect(wrongPassword.statusCode).toBe(401)
    expect(wrongPassword.body.code).toBe(unknownEmail.body.code)
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message)
  })
})

describe('Authenticate user com HTTPS obrigatório (e2e)', () => {
  let app: INestApplication<App>

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(EnvService)
      .useValue(makeEnvService({ ENFORCE_HTTPS: true }))
      .compile()

    app = moduleFixture.createNestApplication()
    await app.init()
  })

  afterAll(async () => {
    await app.close()
  })

  it('POST /sessions em HTTP é redirecionado e não emite token (RNF-0007)', async () => {
    const response = await request(app.getHttpServer())
      .post('/sessions')
      .set('x-forwarded-proto', 'http')
      .send({ email: 'ana@example.com', password: '12345678' })

    expect(response.statusCode).toBe(308)
    expect(response.body.accessToken).toBeUndefined()
  })
})
