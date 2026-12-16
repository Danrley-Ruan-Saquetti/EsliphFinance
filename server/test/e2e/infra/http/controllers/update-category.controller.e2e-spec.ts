import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('Update category (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string
  let parentId: string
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

    const parent = await request(app.getHttpServer())
      .post('/categories')
      .set('authorization', `Bearer ${accessToken}`)
      .send({ name: 'Alimentação', nature: 'expense', icon: 'utensils', color: '#ff8800' })
    const category = await request(app.getHttpServer())
      .post('/categories')
      .set('authorization', `Bearer ${accessToken}`)
      .send({ name: 'Mercado', nature: 'expense', icon: 'cart', color: '#00ff00' })

    parentId = parent.body.category.id
    categoryId = category.body.category.id
  })

  afterAll(async () => {
    await app.close()
  })

  it('PATCH /categories/:categoryId grava a alteração e a categoria pai', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/categories/${categoryId}`)
      .set('authorization', `Bearer ${accessToken}`)
      .send({ name: 'Supermercado', parentId })

    const category = await request(app.getHttpServer()).get(`/categories/${categoryId}`).set('authorization', `Bearer ${accessToken}`)

    expect(response.statusCode).toBe(200)
    expect(category.body.category).toMatchObject({ name: 'Supermercado', parentId })
  })

  it('PATCH /categories/:categoryId responde 422 quando a natureza fica incompatível com a categoria pai', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/categories/${categoryId}`)
      .set('authorization', `Bearer ${accessToken}`)
      .send({ nature: 'income' })

    expect(response.statusCode).toBe(422)
    expect(response.body.code).toBe('INCOMPATIBLE_CATEGORY_NATURE')
  })

  it('PATCH /categories/:categoryId responde 404 para a categoria de outro usuário', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/categories/${categoryId}`)
      .set('authorization', `Bearer ${otherAccessToken}`)
      .send({ name: 'Invasão' })

    expect(response.statusCode).toBe(404)
  })

  it('PATCH /categories/:categoryId responde 422 quando o corpo é inválido', async () => {
    const response = await request(app.getHttpServer()).patch(`/categories/${categoryId}`).set('authorization', `Bearer ${accessToken}`).send({ name: '   ' })

    expect(response.statusCode).toBe(422)
  })
})
