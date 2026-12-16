import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('List tags (e2e)', () => {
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

  it('GET /tags responde só as tags do usuário do token', async () => {
    await createTag(anaToken, 'Viagem')
    await createTag(biaToken, 'Mercado')

    const response = await request(app.getHttpServer()).get('/tags').set('authorization', `Bearer ${anaToken}`)

    expect(response.statusCode).toBe(200)
    expect(response.body.tags).toEqual([expect.objectContaining({ name: 'Viagem' })])
  })
})
