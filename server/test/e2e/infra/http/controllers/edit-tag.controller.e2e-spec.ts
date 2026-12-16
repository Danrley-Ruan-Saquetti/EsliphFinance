import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('Edit tag (e2e)', () => {
  let app: INestApplication<App>
  let anaToken: string
  let biaToken: string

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
    biaToken = await authenticate('Bia', 'bia@example.com')
  })

  afterAll(async () => {
    await app.close()
  })

  it('PATCH /tags/:tagId grava o nome novo', async () => {
    const tagId = await createTag(anaToken, 'Viagem')

    const response = await request(app.getHttpServer()).patch(`/tags/${tagId}`).set('authorization', `Bearer ${anaToken}`).send({ name: 'Férias' })
    const tag = await request(app.getHttpServer()).get(`/tags/${tagId}`).set('authorization', `Bearer ${anaToken}`)

    expect(response.statusCode).toBe(200)
    expect(tag.body.tag.name).toBe('Férias')
  })

  it('PATCH /tags/:tagId responde 409 quando o nome é de outra tag do usuário', async () => {
    await createTag(anaToken, 'Mercado')
    const tagId = await createTag(anaToken, 'Saúde')

    const response = await request(app.getHttpServer()).patch(`/tags/${tagId}`).set('authorization', `Bearer ${anaToken}`).send({ name: 'mercado' })

    expect(response.statusCode).toBe(409)
  })

  it('PATCH /tags/:tagId responde 404 para a tag de outro usuário', async () => {
    const tagId = await createTag(biaToken, 'Casa')

    const response = await request(app.getHttpServer()).patch(`/tags/${tagId}`).set('authorization', `Bearer ${anaToken}`).send({ name: 'Lar' })

    expect(response.statusCode).toBe(404)
  })

  it('PATCH /tags/:tagId responde 422 sem nome', async () => {
    const tagId = await createTag(anaToken, 'Lazer')

    const response = await request(app.getHttpServer()).patch(`/tags/${tagId}`).set('authorization', `Bearer ${anaToken}`).send({})

    expect(response.statusCode).toBe(422)
  })
})
