import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { users } from '@infra/database/drizzle/schemas'
import { cleanDatabase } from '@tests/database/clean-database'

describe('UserController (e2e)', () => {
  let app: INestApplication<App>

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

  async function authenticate(): Promise<string> {
    await request(app.getHttpServer()).post('/users').send({ name: 'Ana', email: 'ana@example.com', password: '12345678' })

    const session = await request(app.getHttpServer()).post('/sessions').send({ email: 'ana@example.com', password: '12345678' })

    return session.body.accessToken
  }

  describe('Register user', () => {
    beforeAll(async () => {
      await cleanDatabase(app)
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

  describe('Get profile', () => {
    let accessToken: string

    beforeAll(async () => {
      await cleanDatabase(app)

      accessToken = await authenticate()
    })

    it('GET /me responde o perfil do usuário do token', async () => {
      const response = await request(app.getHttpServer()).get('/me').set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.user).toMatchObject({ name: 'Ana', email: 'ana@example.com', createPastTransactionsAsPlanned: false })
    })

    it('GET /me responde 401 sem token', async () => {
      const response = await request(app.getHttpServer()).get('/me')

      expect(response.statusCode).toBe(401)
    })
  })

  describe('Update profile', () => {
    let accessToken: string

    beforeAll(async () => {
      await cleanDatabase(app)

      accessToken = await authenticate()
    })

    it('PATCH /me grava nome, fuso e preferência', async () => {
      const response = await request(app.getHttpServer())
        .patch('/me')
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: 'Ana Souza', timeZone: 'UTC', createPastTransactionsAsPlanned: true })

      const profile = await request(app.getHttpServer()).get('/me').set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(profile.body.user).toMatchObject({ name: 'Ana Souza', timeZone: 'UTC', createPastTransactionsAsPlanned: true })
    })

    it('PATCH /me responde 422 quando o fuso é inválido', async () => {
      const response = await request(app.getHttpServer()).patch('/me').set('authorization', `Bearer ${accessToken}`).send({ timeZone: '+03:00' })

      expect(response.statusCode).toBe(422)
    })
  })
})
