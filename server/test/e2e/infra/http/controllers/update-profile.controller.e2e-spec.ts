import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('Update profile (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string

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
  })

  afterAll(async () => {
    await app.close()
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
