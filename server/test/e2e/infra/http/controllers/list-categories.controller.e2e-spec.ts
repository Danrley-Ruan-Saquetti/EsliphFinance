import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('List categories (e2e)', () => {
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

    await request(app.getHttpServer())
      .post('/categories')
      .set('authorization', `Bearer ${accessToken}`)
      .send({ name: 'Alimentação', nature: 'expense', icon: 'utensils', color: '#ff8800' })
  })

  afterAll(async () => {
    await app.close()
  })

  it('GET /categories responde as categorias do usuário do token', async () => {
    const response = await request(app.getHttpServer()).get('/categories').set('authorization', `Bearer ${accessToken}`)

    expect(response.statusCode).toBe(200)
    expect(response.body.categories).toHaveLength(1)
    expect(response.body.categories[0]).toMatchObject({ name: 'Alimentação', nature: 'expense', parentId: null })
  })

  it('GET /categories responde 401 sem token', async () => {
    const response = await request(app.getHttpServer()).get('/categories')

    expect(response.statusCode).toBe(401)
  })
})
