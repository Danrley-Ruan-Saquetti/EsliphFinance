import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { SeriesEditor } from '@domain/transaction/application/services/series-editor'
import { SeriesRemover } from '@domain/transaction/application/services/series-remover'
import { TransactionEditor } from '@domain/transaction/application/services/transaction-editor'
import { DeleteOccurrenceUseCase } from '@domain/transaction/application/use-cases/delete-occurrence'
import { EditOccurrenceUseCase } from '@domain/transaction/application/use-cases/edit-occurrence'
import { RecurrenceEditScope } from '@domain/transaction/enterprise/entities/recurrence-edit-scope'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { RecurrenceController } from '@infra/http/controllers/recurrence.controller'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { FakeClock } from '@tests/fakes/fake-clock'

const JANUARY_10 = LocalDate.parse('2027-01-10')

let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let sut: RecurrenceController

describe('RecurrenceController', () => {
  beforeEach(async () => {
    const accountsRepository = new InMemoryAccountsRepository()
    const invoicesRepository = new InMemoryInvoicesRepository()

    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()

    const refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    const unitOfWork = new InMemoryUnitOfWork()
    const transactionEditor = new TransactionEditor(
      accountsRepository,
      new InMemoryCategoriesRepository(),
      new InMemoryDebitCardsRepository(),
      new InMemoryUsersRepository(),
      new FakeClock(new Date('2026-12-17T15:00:00Z')),
      invoicesRepository,
      refundsRepository,
      new InMemoryTagsRepository(),
    )

    sut = new RecurrenceController(
      new EditOccurrenceUseCase(
        { transactionsRepository, recurrencesRepository, accountsRepository, invoicesRepository },
        transactionEditor,
        new SeriesEditor(transactionsRepository, recurrencesRepository, accountsRepository, transactionEditor),
        unitOfWork,
      ),
      new DeleteOccurrenceUseCase(
        { recurrencesRepository, accountsRepository },
        new SeriesRemover(transactionsRepository, recurrencesRepository, refundsRepository, accountsRepository),
        unitOfWork,
      ),
    )

    await recurrencesRepository.create(
      makeStandardRecurrence({ ownerId: new UniqueEntityID('owner-a'), startDate: LocalDate.parse('2026-12-10') }, new UniqueEntityID('recurrence-1')),
    )
  })

  describe('edit', () => {
    it('deve responder a ocorrência gravada, com o id dela (RN-0063, RN-0066)', async () => {
      const response = await sut.edit('recurrence-1', JANUARY_10, { amount: Money.fromCents(100) }, { id: 'owner-a' })

      expect(response.transaction).toMatchObject({
        id: transactionsRepository.items[0].id.toString(),
        isCalculatedOccurrence: false,
        amount: { amountInCents: 100 },
        date: '2027-01-10',
      })
    })

    it('deve responder sem id a ocorrência que continua calculada (RN-0063, RN-0066)', async () => {
      const body = { amount: Money.fromCents(100), scope: RecurrenceEditScope.All }

      const response = await sut.edit('recurrence-1', JANUARY_10, body, { id: 'owner-a' })

      expect(response.transaction).toMatchObject({ id: null, isCalculatedOccurrence: true, amount: { amountInCents: 100 } })
    })

    it('deve lançar o erro do caso de uso quando a repetição é de outro usuário (RN-0011)', async () => {
      await expect(sut.edit('recurrence-1', JANUARY_10, {}, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('delete', () => {
    it('deve excluir a ocorrência do usuário do token no escopo pedido (RN-0066)', async () => {
      await sut.delete('recurrence-1', JANUARY_10, { scope: RecurrenceEditScope.All }, { id: 'owner-a' })

      expect(recurrencesRepository.items).toHaveLength(0)
    })

    it('deve lançar o erro do caso de uso quando a repetição é de outro usuário (RN-0011)', async () => {
      await expect(sut.delete('recurrence-1', JANUARY_10, {}, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })
})
