import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { ArchiveDebitCardUseCase } from '@domain/account/application/use-cases/archive-debit-card'
import { CreateDebitCardUseCase } from '@domain/account/application/use-cases/create-debit-card'
import { DeleteDebitCardUseCase } from '@domain/account/application/use-cases/delete-debit-card'
import { DebitCardHasTransactionsError } from '@domain/account/application/use-cases/errors/debit-card-has-transactions-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { GetDebitCardUseCase } from '@domain/account/application/use-cases/get-debit-card'
import { ListDebitCardsUseCase } from '@domain/account/application/use-cases/list-debit-cards'
import { UnarchiveDebitCardUseCase } from '@domain/account/application/use-cases/unarchive-debit-card'
import { UpdateDebitCardUseCase } from '@domain/account/application/use-cases/update-debit-card'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { DebitCardController } from '@infra/http/controllers/debit-card.controller'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeDebitCard } from '@tests/factories/make-debit-card'
import { makeTransaction } from '@tests/factories/make-transaction'
import { FakeClock } from '@tests/fakes/fake-clock'

const ownerId = new UniqueEntityID('owner-a')
const NOW = new Date('2026-12-28T12:00:00Z')

let debitCardsRepository: InMemoryDebitCardsRepository
let accountsRepository: InMemoryAccountsRepository
let transactionsRepository: InMemoryTransactionsRepository
let sut: DebitCardController

describe('DebitCardController', () => {
  beforeEach(async () => {
    debitCardsRepository = new InMemoryDebitCardsRepository()
    accountsRepository = new InMemoryAccountsRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    sut = new DebitCardController(
      new CreateDebitCardUseCase(debitCardsRepository, accountsRepository),
      new ListDebitCardsUseCase(debitCardsRepository),
      new GetDebitCardUseCase(debitCardsRepository),
      new UpdateDebitCardUseCase(debitCardsRepository, accountsRepository, transactionsRepository, new InMemoryRecurrencesRepository()),
      new ArchiveDebitCardUseCase(debitCardsRepository, new FakeClock(NOW)),
      new UnarchiveDebitCardUseCase(debitCardsRepository),
      new DeleteDebitCardUseCase(debitCardsRepository, transactionsRepository, new InMemoryRecurrencesRepository()),
    )

    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('account-1')))
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card-account')))
  })

  describe('create', () => {
    it('deve cadastrar o cartão de débito para o usuário do token (RN-0010, RN-0027)', async () => {
      const response = await sut.create({ accountId: 'account-1', name: 'Débito Nubank' }, { id: 'owner-a' })

      expect(response.debitCard).toMatchObject({ accountId: 'account-1', name: 'Débito Nubank' })
      expect(debitCardsRepository.items[0].ownerId.toString()).toBe('owner-a')
    })

    it('deve lançar o erro do caso de uso quando a conta é de grupo "Cartão de Crédito" (RN-0026)', async () => {
      const execution = sut.create({ accountId: 'credit-card-account', name: 'Débito Nubank' }, { id: 'owner-a' })

      await expect(execution).rejects.toBeInstanceOf(IncompatibleAccountGroupTypeError)
    })
  })

  describe('list', () => {
    it('deve responder só os cartões de débito do usuário do token (RN-0011)', async () => {
      await debitCardsRepository.create(makeDebitCard({ ownerId, name: 'Débito Nubank' }))
      await debitCardsRepository.create(makeDebitCard({ ownerId: new UniqueEntityID('owner-b'), name: 'Débito Inter' }))

      const response = await sut.list({ selectable: false }, { id: 'owner-a' })

      expect(response.debitCards.map(debitCard => debitCard.name)).toEqual(['Débito Nubank'])
    })

    it('deve omitir os cartões arquivados quando o filtro de seleção é pedido (RN-0104)', async () => {
      await debitCardsRepository.create(makeDebitCard({ ownerId, name: 'Em uso' }))
      await debitCardsRepository.create(makeDebitCard({ ownerId, name: 'Fora de uso', archivedAt: new Date('2026-12-01T12:00:00Z') }))

      const response = await sut.list({ selectable: true }, { id: 'owner-a' })

      expect(response.debitCards.map(debitCard => debitCard.name)).toEqual(['Em uso'])
    })
  })

  describe('get', () => {
    it('deve responder o cartão de débito do usuário do token', async () => {
      await debitCardsRepository.create(makeDebitCard({ ownerId, name: 'Débito Nubank' }, new UniqueEntityID('card-1')))

      const response = await sut.get('card-1', { id: 'owner-a' })

      expect(response.debitCard).toMatchObject({ id: 'card-1', name: 'Débito Nubank' })
    })

    it('deve lançar o erro do caso de uso quando o cartão de débito é de outro usuário (RN-0011)', async () => {
      await debitCardsRepository.create(makeDebitCard({ ownerId }, new UniqueEntityID('card-1')))

      const execution = sut.get('card-1', { id: 'owner-b' })

      await expect(execution).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('update', () => {
    it('deve responder o cartão de débito editado do usuário do token', async () => {
      await debitCardsRepository.create(makeDebitCard({ ownerId, name: 'Débito Nubank' }, new UniqueEntityID('card-1')))

      const response = await sut.update('card-1', { name: 'Débito Roxo', accountId: 'account-1' }, { id: 'owner-a' })

      expect(response.debitCard).toMatchObject({ name: 'Débito Roxo', accountId: 'account-1' })
    })

    it('deve lançar o erro do caso de uso quando o cartão de débito é de outro usuário (RN-0011)', async () => {
      await debitCardsRepository.create(makeDebitCard({ ownerId }, new UniqueEntityID('card-1')))

      const execution = sut.update('card-1', { name: 'Débito Roxo' }, { id: 'owner-b' })

      await expect(execution).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('archive', () => {
    it('deve responder o cartão de débito arquivado do usuário do token (RN-0104)', async () => {
      await debitCardsRepository.create(makeDebitCard({ ownerId }, new UniqueEntityID('card-1')))

      const response = await sut.archive('card-1', { id: 'owner-a' })

      expect(response.debitCard).toMatchObject({ id: 'card-1', archivedAt: NOW.toISOString() })
    })

    it('deve lançar o erro do caso de uso quando o cartão de débito é de outro usuário (RN-0011)', async () => {
      await debitCardsRepository.create(makeDebitCard({ ownerId }, new UniqueEntityID('card-1')))

      const execution = sut.archive('card-1', { id: 'owner-b' })

      await expect(execution).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('unarchive', () => {
    it('deve responder o cartão de débito desarquivado do usuário do token (RN-0105)', async () => {
      await debitCardsRepository.create(makeDebitCard({ ownerId, archivedAt: NOW }, new UniqueEntityID('card-1')))

      const response = await sut.unarchive('card-1', { id: 'owner-a' })

      expect(response.debitCard).toMatchObject({ id: 'card-1', archivedAt: null })
    })

    it('deve lançar o erro do caso de uso quando o cartão de débito é de outro usuário (RN-0011)', async () => {
      await debitCardsRepository.create(makeDebitCard({ ownerId, archivedAt: NOW }, new UniqueEntityID('card-1')))

      const execution = sut.unarchive('card-1', { id: 'owner-b' })

      await expect(execution).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('delete', () => {
    it('deve excluir o cartão de débito sem transações do usuário do token (RN-0103)', async () => {
      await debitCardsRepository.create(makeDebitCard({ ownerId }, new UniqueEntityID('card-1')))

      await sut.delete('card-1', { id: 'owner-a' })

      expect(debitCardsRepository.items).toHaveLength(0)
    })

    it('deve lançar o erro do caso de uso quando o cartão de débito possui transações (RN-0103)', async () => {
      await debitCardsRepository.create(makeDebitCard({ ownerId }, new UniqueEntityID('card-1')))
      await transactionsRepository.create(makeTransaction({ ownerId, debitCardId: new UniqueEntityID('card-1') }))

      const execution = sut.delete('card-1', { id: 'owner-a' })

      await expect(execution).rejects.toBeInstanceOf(DebitCardHasTransactionsError)
    })
  })
})
