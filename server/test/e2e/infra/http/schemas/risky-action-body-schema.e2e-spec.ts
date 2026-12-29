import { Body, Controller, HttpCode, HttpStatus, INestApplication, Param, Post } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { Public } from '@infra/auth/public-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { type RiskyActionBody, riskyActionBodySchema } from '@infra/http/schemas/risky-action-body-schema'
import { FakeRiskyAction } from '@tests/fakes/fake-risky-action'

let riskyAction: FakeRiskyAction

@Controller('/e2e-risky-action')
class RiskyActionProbeController {
  @Public()
  @Post('/:recordId')
  @HttpCode(HttpStatus.OK)
  async handle(@Param('recordId') recordId: string, @Body(new ZodValidationPipe(riskyActionBodySchema)) body: RiskyActionBody) {
    const result = await riskyAction.execute({ ...body, recordId })

    if (result.isLeft()) {
      throw result.value
    }

    return result.value
  }
}

describe('Confirmação da ação de risco (e2e)', () => {
  let app: INestApplication<App>

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [RiskyActionProbeController],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.init()
  })

  beforeEach(() => {
    riskyAction = new FakeRiskyAction()
  })

  afterAll(async () => {
    await app.close()
  })

  it('responde 422 e não executa nada quando a requisição não tem corpo (RN-0114)', async () => {
    const response = await request(app.getHttpServer()).post('/e2e-risky-action/record-1')

    expect(response.statusCode).toBe(422)
    expect(response.body.code).toBe('RISKY_ACTION_NOT_CONFIRMED')

    expect(riskyAction.executedRecordIds).toEqual([])
  })

  it('responde 422 de validação e não executa nada quando a confirmação não é booleana (RN-0114)', async () => {
    const response = await request(app.getHttpServer()).post('/e2e-risky-action/record-1').send({ confirmed: 'true' })

    expect(response.statusCode).toBe(422)
    expect(response.body.code).toBe('VALIDATION_FAILED')

    expect(riskyAction.executedRecordIds).toEqual([])
  })

  it('executa quando a confirmação é enviada (RN-0114)', async () => {
    const response = await request(app.getHttpServer()).post('/e2e-risky-action/record-1').send({ confirmed: true })

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({ recordId: 'record-1' })

    expect(riskyAction.executedRecordIds).toEqual(['record-1'])
  })
})
