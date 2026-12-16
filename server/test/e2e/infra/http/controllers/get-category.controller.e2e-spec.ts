import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('Get category (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string
  let categoryId: string

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.init()
    await cleanDatabase(app)
    await request(app.getHttpServer()).post('/users').send({ name: 'Ana', email: 'ana@example.com', password: '12345678' })
    await request(app.getHttpServer()).post('/users').send({ name: 'Bia', email: 'bia@example.com', password: '12345678' })

    const session = await request(app.getHttpServer()).post('/sessions').send({ email: 'ana@example.com', password: '12345678' })
    const otherSession = await request(app.getHttpServer()).post('/sessions').send({ email: 'bia@example.com', password: '12345678' })

    accessToken = session.body.accessToken
    otherAccessToken = otherSession.body.accessToken

    const category = await request(app.getHttpServer())
      .post('/categories')
      .set('authorization', `Bearer ${accessToken}`)
      .send({ name: 'Alimentação', nature: 'expense', icon: 'utensils', color: '#ff8800' })

    categoryId = category.body.category.id
  })

  afterAll(async () => {
    await app.close()
  })

  it('GET /categories/:categoryId responde a categoria do usuário do token', async () => {
    const response = await request(app.getHttpServer()).get(`/categories/${categoryId}`).set('authorization', `Bearer ${accessToken}`)

    expect(response.statusCode).toBe(200)
    expect(response.body.category).toMatchObject({ id: categoryId, name: 'Alimentação' })
  })

  it('GET /categories/:categoryId responde 404 para a categoria de outro usuário', async () => {
    const response = await request(app.getHttpServer()).get(`/categories/${categoryId}`).set('authorization', `Bearer ${otherAccessToken}`)

    expect(response.statusCode).toBe(404)
  })

  it('GET /categories/:categoryId responde 422 quando o identificador é inválido', async () => {
    const response = await request(app.getHttpServer()).get('/categories/nao-e-uuid').set('authorization', `Bearer ${accessToken}`)

    expect(response.statusCode).toBe(422)
  })
})
