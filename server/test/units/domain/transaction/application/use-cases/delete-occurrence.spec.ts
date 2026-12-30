import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { SeriesRemover } from '@domain/transaction/application/services/series-remover'
import { DeleteOccurrenceUseCase } from '@domain/transaction/application/use-cases/delete-occurrence'
import { RecurrenceEditScope } from '@domain/transaction/enterprise/entities/recurrence-edit-scope'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'

const february = LocalDate.parse('2027-02-10')
const request = { recurrenceId: 'recurrence-1', occurrenceDate: february, ownerId: 'owner-a' }

let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let sut: DeleteOccurrenceUseCase

describe('Excluir ocorrência', () => {
  beforeEach(async () => {
    const accountsRepository = new InMemoryAccountsRepository()

    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()

    const refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    const seriesRemover = new SeriesRemover(transactionsRepository, recurrencesRepository, refundsRepository, accountsRepository)

    sut = new DeleteOccurrenceUseCase({ recurrencesRepository, accountsRepository }, seriesRemover, new InMemoryUnitOfWork())

    await recurrencesRepository.create(makeStandardRecurrence({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('recurrence-1')))
  })

  function calculatedDates(): string[] {
    const until = LocalDate.parse('2027-04-30')

    return recurrencesRepository.items.flatMap(recurrence => recurrence.listOccurrences({ to: until })).map(({ date }) => date.toString())
  }

  it('deve excluir somente a ocorrência quando o escopo não é informado, sem gravar transação (RN-0063, RN-0066)', async () => {
    const result = await sut.execute(request)

    expect(result.isRight()).toBe(true)
    expect(calculatedDates()).toEqual(['2027-01-10', '2027-03-10', '2027-04-10'])
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve encerrar a série antes da ocorrência com o escopo "Esta e as futuras" (RN-0066)', async () => {
    await sut.execute({ ...request, scope: RecurrenceEditScope.ThisAndFuture })

    expect(calculatedDates()).toEqual(['2027-01-10'])
  })

  it('deve excluir a série com o escopo "Todas" (RN-0066)', async () => {
    await sut.execute({ ...request, scope: RecurrenceEditScope.All })

    expect(recurrencesRepository.items).toHaveLength(0)
  })

  it.each([
    ['a repetição é de outro usuário (RN-0010, RN-0011)', { ownerId: 'owner-b' }],
    ['a repetição não existe', { recurrenceId: 'missing-recurrence' }],
    ['a série não gera a data (RN-0061)', { occurrenceDate: LocalDate.parse('2027-02-11') }],
  ])('deve responder ResourceNotFoundError quando %s', async (_, override) => {
    const result = await sut.execute({ ...request, ...override })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }

    expect(calculatedDates()).toHaveLength(4)
  })

  it('deve responder ResourceNotFoundError quando a ocorrência já foi excluída (RN-0066)', async () => {
    await sut.execute(request)

    const result = await sut.execute(request)

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })
})
