import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { users } from '@infra/database/drizzle/schemas'
import { cleanDatabase } from '@tests/database/clean-database'

describe('Register user (e2e)', () => {
  let app: INestApplication<App>

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.init()
    await cleanDatabase(app)
  })

  afterAll(async () => {
    await app.close()
  })

  it('POST /users cadastra sem credencial e não grava a senha em claro', async () => {
    const response = await request(app.getHttpServer()).post('/users').send({ name: 'Ana', email: 'ana@example.com', password: '12345678' })

    const [record] = await app.get(DrizzleService).db.select().from(users)

    expect(response.statusCode).toBe(201)
    expect(response.body.user).toMatchObject({ name: 'Ana', email: 'ana@example.com', timeZone: 'America/Sao_Paulo' })
    expect(JSON.stringify(response.body)).not.toContain('12345678')
    expect(record.passwordHash).not.toBe('12345678')
  })

  it('POST /users responde 409 quando o e-mail já está em uso', async () => {
    const response = await request(app.getHttpServer()).post('/users').send({ name: 'Ana', email: 'ANA@example.com', password: '12345678' })

    expect(response.statusCode).toBe(409)
    expect(response.body.code).toBe('EMAIL_ALREADY_IN_USE')
  })

  it('POST /users responde 422 quando a senha tem 7 caracteres', async () => {
    const response = await request(app.getHttpServer()).post('/users').send({ name: 'Bia', email: 'bia@example.com', password: '1234567' })

    expect(response.statusCode).toBe(422)
    expect(response.body.code).toBe('VALIDATION_FAILED')
  })
})
