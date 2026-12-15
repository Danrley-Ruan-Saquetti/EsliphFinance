import { Controller, Get, INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { cleanDatabase } from '@tests/database/clean-database'

@Controller('/e2e-protected')
class ProtectedProbeController {
  @Get()
  handle(@CurrentUser() currentUser: AuthenticatedUser) {
    return currentUser
  }
}

describe('Guard de autenticação (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProtectedProbeController],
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

  it('rota sem @Public() entrega o usuário do token válido', async () => {
    const response = await request(app.getHttpServer()).get('/e2e-protected').set('authorization', `Bearer ${accessToken}`)

    expect(response.statusCode).toBe(200)
    expect(response.body.id).toEqual(expect.any(String))
  })

  it('rota sem @Public() responde o mesmo 401 sem header e com token inválido', async () => {
    const withoutHeader = await request(app.getHttpServer()).get('/e2e-protected')
    const invalidToken = await request(app.getHttpServer()).get('/e2e-protected').set('authorization', 'Bearer token-invalido')

    expect(withoutHeader.statusCode).toBe(401)
    expect(invalidToken.statusCode).toBe(401)
    expect(invalidToken.body.code).toBe(withoutHeader.body.code)
    expect(invalidToken.body.message).toBe(withoutHeader.body.message)
  })

  it('GET /status continua público', async () => {
    const response = await request(app.getHttpServer()).get('/status')

    expect(response.statusCode).toBe(200)
  })
})
