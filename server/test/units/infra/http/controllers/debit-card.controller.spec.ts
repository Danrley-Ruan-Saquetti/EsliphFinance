import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { CreateDebitCardUseCase } from '@domain/account/application/use-cases/create-debit-card'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { GetDebitCardUseCase } from '@domain/account/application/use-cases/get-debit-card'
import { ListDebitCardsUseCase } from '@domain/account/application/use-cases/list-debit-cards'
import { UpdateDebitCardUseCase } from '@domain/account/application/use-cases/update-debit-card'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { DebitCardController } from '@infra/http/controllers/debit-card.controller'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeDebitCard } from '@tests/factories/make-debit-card'

const ownerId = new UniqueEntityID('owner-a')

let debitCardsRepository: InMemoryDebitCardsRepository
let accountsRepository: InMemoryAccountsRepository
let sut: DebitCardController

describe('DebitCardController', () => {
  beforeEach(async () => {
    debitCardsRepository = new InMemoryDebitCardsRepository()
    accountsRepository = new InMemoryAccountsRepository()
    sut = new DebitCardController(
      new CreateDebitCardUseCase(debitCardsRepository, accountsRepository),
      new ListDebitCardsUseCase(debitCardsRepository),
      new GetDebitCardUseCase(debitCardsRepository),
      new UpdateDebitCardUseCase(debitCardsRepository, accountsRepository),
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

      const response = await sut.list({ id: 'owner-a' })

      expect(response.debitCards.map(debitCard => debitCard.name)).toEqual(['Débito Nubank'])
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
})
