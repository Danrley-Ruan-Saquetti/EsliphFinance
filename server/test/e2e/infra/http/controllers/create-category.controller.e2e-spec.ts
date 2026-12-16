import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('Create category (e2e)', () => {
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

  it('POST /categories cria a categoria e a subcategoria', async () => {
    const parent = await request(app.getHttpServer())
      .post('/categories')
      .set('authorization', `Bearer ${accessToken}`)
      .send({ name: 'Alimentação', nature: 'expense', icon: 'utensils', color: '#ff8800' })

    const subcategory = await request(app.getHttpServer())
      .post('/categories')
      .set('authorization', `Bearer ${accessToken}`)
      .send({ name: 'Mercado', nature: 'expense', icon: 'cart', color: '#00ff00', parentId: parent.body.category.id })

    expect(parent.statusCode).toBe(201)
    expect(parent.body.category).toMatchObject({ name: 'Alimentação', nature: 'expense', icon: 'utensils', color: '#ff8800', parentId: null })
    expect(subcategory.statusCode).toBe(201)
    expect(subcategory.body.category.parentId).toBe(parent.body.category.id)
  })

  it('POST /categories responde 409 quando o nome já existe no mesmo nível', async () => {
    const response = await request(app.getHttpServer())
      .post('/categories')
      .set('authorization', `Bearer ${accessToken}`)
      .send({ name: 'alimentação', nature: 'expense', icon: 'utensils', color: '#ff8800' })

    expect(response.statusCode).toBe(409)
    expect(response.body.code).toBe('CATEGORY_NAME_ALREADY_IN_USE')
  })

  it('POST /categories responde 422 quando a natureza é inválida', async () => {
    const response = await request(app.getHttpServer())
      .post('/categories')
      .set('authorization', `Bearer ${accessToken}`)
      .send({ name: 'Transferências', nature: 'transfer', icon: 'arrows', color: '#cccccc' })

    expect(response.statusCode).toBe(422)
  })

  it('POST /categories responde 401 sem token', async () => {
    const response = await request(app.getHttpServer()).post('/categories').send({ name: 'Lazer', nature: 'expense', icon: 'ball', color: '#cccccc' })

    expect(response.statusCode).toBe(401)
  })
})
