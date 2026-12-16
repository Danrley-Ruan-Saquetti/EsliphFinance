import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('TagController (e2e)', () => {
  let app: INestApplication<App>
  let anaToken: string
  let biaToken: string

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

  async function authenticate(name: string, email: string): Promise<string> {
    await request(app.getHttpServer()).post('/users').send({ name, email, password: '12345678' })

    const session = await request(app.getHttpServer()).post('/sessions').send({ email, password: '12345678' })

    return session.body.accessToken
  }

  async function resetUsers(): Promise<void> {
    await cleanDatabase(app)

    anaToken = await authenticate('Ana', 'ana@example.com')
    biaToken = await authenticate('Bia', 'bia@example.com')
  }

  async function createTag(accessToken: string, name: string): Promise<string> {
    const response = await request(app.getHttpServer()).post('/tags').set('authorization', `Bearer ${accessToken}`).send({ name })

    return response.body.tag.id
  }

  describe('Create tag', () => {
    beforeAll(resetUsers)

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

  describe('List tags', () => {
    beforeAll(resetUsers)

    it('GET /tags responde só as tags do usuário do token', async () => {
      await createTag(anaToken, 'Viagem')
      await createTag(biaToken, 'Mercado')

      const response = await request(app.getHttpServer()).get('/tags').set('authorization', `Bearer ${anaToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.tags).toEqual([expect.objectContaining({ name: 'Viagem' })])
    })
  })

  describe('Get tag', () => {
    beforeAll(resetUsers)

    it('GET /tags/:tagId responde a tag do usuário do token', async () => {
      const tagId = await createTag(anaToken, 'Viagem')

      const response = await request(app.getHttpServer()).get(`/tags/${tagId}`).set('authorization', `Bearer ${anaToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.tag).toMatchObject({ id: tagId, name: 'Viagem' })
    })

    it('GET /tags/:tagId responde 404 para a tag de outro usuário', async () => {
      const tagId = await createTag(biaToken, 'Mercado')

      const response = await request(app.getHttpServer()).get(`/tags/${tagId}`).set('authorization', `Bearer ${anaToken}`)

      expect(response.statusCode).toBe(404)
    })

    it('GET /tags/:tagId responde 422 para identificador inválido', async () => {
      const response = await request(app.getHttpServer()).get('/tags/nao-e-uuid').set('authorization', `Bearer ${anaToken}`)

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Edit tag', () => {
    beforeAll(resetUsers)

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

  describe('Delete tag', () => {
    beforeAll(resetUsers)

    it('DELETE /tags/:tagId remove a tag do usuário do token', async () => {
      const tagId = await createTag(anaToken, 'Viagem')

      const response = await request(app.getHttpServer()).delete(`/tags/${tagId}`).set('authorization', `Bearer ${anaToken}`)
      const tag = await request(app.getHttpServer()).get(`/tags/${tagId}`).set('authorization', `Bearer ${anaToken}`)

      expect(response.statusCode).toBe(204)
      expect(tag.statusCode).toBe(404)
    })

    it('DELETE /tags/:tagId responde 404 para a tag de outro usuário e a mantém', async () => {
      const tagId = await createTag(biaToken, 'Mercado')

      const response = await request(app.getHttpServer()).delete(`/tags/${tagId}`).set('authorization', `Bearer ${anaToken}`)
      const tag = await request(app.getHttpServer()).get(`/tags/${tagId}`).set('authorization', `Bearer ${biaToken}`)

      expect(response.statusCode).toBe(404)
      expect(tag.statusCode).toBe(200)
    })
  })
})
