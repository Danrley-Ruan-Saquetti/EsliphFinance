import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('Create tag (e2e)', () => {
  let app: INestApplication<App>
  let anaToken: string

  async function authenticate(name: string, email: string): Promise<string> {
    await request(app.getHttpServer()).post('/users').send({ name, email, password: '12345678' })

    const session = await request(app.getHttpServer()).post('/sessions').send({ email, password: '12345678' })

    return session.body.accessToken
  }

  async function createTag(accessToken: string, name: string): Promise<string> {
    const response = await request(app.getHttpServer()).post('/tags').set('authorization', `Bearer ${accessToken}`).send({ name })

    return response.body.tag.id
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.init()
    await cleanDatabase(app)

    anaToken = await authenticate('Ana', 'ana@example.com')
  })

  afterAll(async () => {
    await app.close()
  })

  it('POST /tags cadastra a tag do usuário do token', async () => {
    const response = await request(app.getHttpServer()).post('/tags').set('authorization', `Bearer ${anaToken}`).send({ name: 'Viagem' })

    expect(response.statusCode).toBe(201)
    expect(response.body.tag).toMatchObject({ id: expect.any(String), name: 'Viagem', createdAt: expect.any(String) })
  })

  it('POST /tags responde 409 quando o nome já está em uso', async () => {
    await createTag(anaToken, 'Mercado')

    const response = await request(app.getHttpServer()).post('/tags').set('authorization', `Bearer ${anaToken}`).send({ name: 'MERCADO' })

    expect(response.statusCode).toBe(409)
    expect(response.body.code).toBe('TAG_NAME_ALREADY_IN_USE')
  })

  it('POST /tags responde 422 sem nome', async () => {
    const response = await request(app.getHttpServer()).post('/tags').set('authorization', `Bearer ${anaToken}`).send({ name: '  ' })

    expect(response.statusCode).toBe(422)
  })

  it('POST /tags responde 401 sem token', async () => {
    const response = await request(app.getHttpServer()).post('/tags').send({ name: 'Saúde' })

    expect(response.statusCode).toBe(401)
  })
})
