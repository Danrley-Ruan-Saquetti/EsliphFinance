import { beforeEach, describe, expect, it } from 'vitest'

import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { RiskyActionNotConfirmedError } from '@core/errors/risky-action-not-confirmed-error'
import { FakeRiskyAction } from '@tests/fakes/fake-risky-action'

let sut: FakeRiskyAction

describe('RiskyAction', () => {
  beforeEach(() => {
    sut = new FakeRiskyAction()
  })

  it('deve recusar e não executar nada quando a confirmação não é dada (RN-0114)', async () => {
    const result = await sut.execute({ recordId: 'record-1', confirmed: false })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(RiskyActionNotConfirmedError)

    expect(sut.executedRecordIds).toEqual([])
  })

  it.each(['false', 'true', 1, {}])('deve recusar a confirmação que não é o booleano verdadeiro: %j (RN-0114)', async confirmed => {
    const result = await sut.execute({ recordId: 'record-1', confirmed: confirmed as unknown as boolean })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(RiskyActionNotConfirmedError)

    expect(sut.executedRecordIds).toEqual([])
  })

  it('deve executar e devolver o resultado da operação quando a confirmação é dada (RN-0114)', async () => {
    const result = await sut.execute({ recordId: 'record-1', confirmed: true })

    expect(result.isRight()).toBe(true)
    expect(result.value).toEqual({ recordId: 'record-1' })

    expect(sut.executedRecordIds).toEqual(['record-1'])
  })

  it('deve exigir a confirmação a cada chamada, mesmo depois de uma execução confirmada (RN-0114)', async () => {
    await sut.execute({ recordId: 'record-1', confirmed: true })

    const result = await sut.execute({ recordId: 'record-2', confirmed: false })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(RiskyActionNotConfirmedError)

    expect(sut.executedRecordIds).toEqual(['record-1'])
  })

  it('deve devolver o erro da própria operação quando ela falha depois de confirmada', async () => {
    const result = await sut.execute({ recordId: FakeRiskyAction.MISSING_RECORD_ID, confirmed: true })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve pedir a confirmação sem revelar que o registro não existe (RN-0011, RN-0114)', async () => {
    const result = await sut.execute({ recordId: FakeRiskyAction.MISSING_RECORD_ID, confirmed: false })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(RiskyActionNotConfirmedError)
  })
})
