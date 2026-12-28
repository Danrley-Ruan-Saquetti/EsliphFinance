import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { DeleteDebitCardUseCase } from '@domain/account/application/use-cases/delete-debit-card'
import { DebitCardHasTransactionsError } from '@domain/account/application/use-cases/errors/debit-card-has-transactions-error'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { makeDebitCard } from '@tests/factories/make-debit-card'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeTransaction } from '@tests/factories/make-transaction'

const ownerId = new UniqueEntityID('owner-a')

let debitCardsRepository: InMemoryDebitCardsRepository
let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let sut: DeleteDebitCardUseCase

describe('Excluir cartão de débito', () => {
  beforeEach(async () => {
    debitCardsRepository = new InMemoryDebitCardsRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    sut = new DeleteDebitCardUseCase(debitCardsRepository, transactionsRepository, recurrencesRepository)

    await debitCardsRepository.create(makeDebitCard({ ownerId }, new UniqueEntityID('card-1')))
  })

  it('deve remover do repositório o cartão de débito sem transações do próprio usuário (RN-0010, RN-0103)', async () => {
    const result = await sut.execute({ debitCardId: 'card-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items).toHaveLength(0)
  })

  it('deve remover o cartão de débito arquivado sem transações (RN-0103)', async () => {
    await debitCardsRepository.create(
      makeDebitCard({ ownerId, name: 'Débito Inter', archivedAt: new Date('2026-12-01T12:00:00Z') }, new UniqueEntityID('card-2')),
    )

    const result = await sut.execute({ debitCardId: 'card-2', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items.map(debitCard => debitCard.id.toString())).toEqual(['card-1'])
  })

  it('deve recusar a exclusão e manter o cartão de débito quando ele possui uma transação (RN-0103)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, debitCardId: new UniqueEntityID('card-1') }))

    const result = await sut.execute({ debitCardId: 'card-1', ownerId: 'owner-a' })

    expect(debitCardsRepository.items).toHaveLength(1)
    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(DebitCardHasTransactionsError)
      expect(result.value.message).toContain('arquivado')
    }
  })

  it('deve remover o cartão de débito quando as transações do usuário usam outro cartão (RN-0103)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, debitCardId: new UniqueEntityID('card-2') }))
    await transactionsRepository.create(makeTransaction({ ownerId }))

    const result = await sut.execute({ debitCardId: 'card-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items).toHaveLength(0)
  })

  it('deve recusar a exclusão do cartão de débito usado só pelas ocorrências de uma repetição (RN-0103, RN-0204)', async () => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, debitCardId: new UniqueEntityID('card-1') }))

    const result = await sut.execute({ debitCardId: 'card-1', ownerId: 'owner-a' })

    expect(result.value).toBeInstanceOf(DebitCardHasTransactionsError)
    expect(debitCardsRepository.items).toHaveLength(1)
  })

  it('deve responder ResourceNotFoundError quando o cartão de débito não existe', async () => {
    const result = await sut.execute({ debitCardId: 'card-inexistente', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder como inexistente o cartão de débito de outro usuário e mantê-lo (RN-0010, RN-0011)', async () => {
    const result = await sut.execute({ debitCardId: 'card-1', ownerId: 'owner-b' })

    expect(debitCardsRepository.items).toHaveLength(1)
    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })
})
