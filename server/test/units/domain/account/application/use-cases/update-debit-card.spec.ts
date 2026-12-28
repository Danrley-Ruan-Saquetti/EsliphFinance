import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { DebitCardHasTransactionsError } from '@domain/account/application/use-cases/errors/debit-card-has-transactions-error'
import { DebitCardNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/debit-card-name-already-in-use-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { UpdateDebitCardUseCase } from '@domain/account/application/use-cases/update-debit-card'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeDebitCard } from '@tests/factories/make-debit-card'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeTransaction } from '@tests/factories/make-transaction'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)

let debitCardsRepository: InMemoryDebitCardsRepository
let accountsRepository: InMemoryAccountsRepository
let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let sut: UpdateDebitCardUseCase

describe('Editar cartão de débito', () => {
  beforeEach(async () => {
    debitCardsRepository = new InMemoryDebitCardsRepository()
    accountsRepository = new InMemoryAccountsRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    sut = new UpdateDebitCardUseCase(debitCardsRepository, accountsRepository, transactionsRepository, recurrencesRepository)

    await accountsRepository.create(makeAccount({ ownerId, name: 'Nubank' }, new UniqueEntityID('account-1')))
    await accountsRepository.create(makeAccount({ ownerId, name: 'Inter' }, new UniqueEntityID('account-2')))
    await accountsRepository.create(makeCreditCardAccount({ ownerId, name: 'Nubank Cartão' }, new UniqueEntityID('credit-card-account')))
    await debitCardsRepository.create(
      makeDebitCard({ ownerId, accountId: new UniqueEntityID('account-1'), name: 'Débito Nubank' }, new UniqueEntityID('card-1')),
    )
  })

  it('deve renomear o cartão de débito do próprio usuário e manter a conta vinculada (RN-0010, RN-0027)', async () => {
    const result = await sut.execute({ debitCardId: 'card-1', ownerId: OWNER_ID, name: 'Débito Roxo' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items[0].name).toBe('Débito Roxo')
    expect(debitCardsRepository.items[0].accountId.toString()).toBe('account-1')
  })

  it('deve vincular outra conta "Padrão" do usuário e manter o nome (RN-0026)', async () => {
    const result = await sut.execute({ debitCardId: 'card-1', ownerId: OWNER_ID, accountId: 'account-2' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items[0].accountId.toString()).toBe('account-2')
    expect(debitCardsRepository.items[0].name).toBe('Débito Nubank')
  })

  it('deve recusar a troca da conta vinculada do cartão de débito com transações, sem alterar o cartão (RN-0212)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, accountId: new UniqueEntityID('account-1'), debitCardId: new UniqueEntityID('card-1') }))

    const result = await sut.execute({ debitCardId: 'card-1', ownerId: OWNER_ID, accountId: 'account-2', name: 'Débito Roxo' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(DebitCardHasTransactionsError)
    expect(debitCardsRepository.items[0].accountId.toString()).toBe('account-1')
    expect(debitCardsRepository.items[0].name).toBe('Débito Nubank')
  })

  it('deve recusar a troca da conta vinculada do cartão de débito usado só pelas ocorrências de uma repetição (RN-0212, RN-0204)', async () => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, debitCardId: new UniqueEntityID('card-1') }))

    const result = await sut.execute({ debitCardId: 'card-1', ownerId: OWNER_ID, accountId: 'account-2' })

    expect(result.value).toBeInstanceOf(DebitCardHasTransactionsError)
    expect(debitCardsRepository.items[0].accountId.toString()).toBe('account-1')
  })

  it('deve aceitar a troca da conta vinculada quando só outro cartão de débito tem transações (RN-0212)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, accountId: new UniqueEntityID('account-1'), debitCardId: new UniqueEntityID('card-2') }))

    const result = await sut.execute({ debitCardId: 'card-1', ownerId: OWNER_ID, accountId: 'account-2' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items[0].accountId.toString()).toBe('account-2')
  })

  it('deve aceitar informar a própria conta vinculada do cartão de débito com transações, que não é troca (RN-0212)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, accountId: new UniqueEntityID('account-1'), debitCardId: new UniqueEntityID('card-1') }))

    const result = await sut.execute({ debitCardId: 'card-1', ownerId: OWNER_ID, accountId: 'account-1', name: 'Débito Roxo' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items[0].accountId.toString()).toBe('account-1')
    expect(debitCardsRepository.items[0].name).toBe('Débito Roxo')
  })

  it('deve renomear o cartão de débito com transações quando a conta vinculada não é informada (RN-0212)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, accountId: new UniqueEntityID('account-1'), debitCardId: new UniqueEntityID('card-1') }))

    const result = await sut.execute({ debitCardId: 'card-1', ownerId: OWNER_ID, name: 'Débito Roxo' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items[0].name).toBe('Débito Roxo')
  })

  it('deve responder IncompatibleAccountGroupTypeError ao vincular uma conta de grupo "Cartão de Crédito" e não alterar o cartão (RN-0026)', async () => {
    const result = await sut.execute({ debitCardId: 'card-1', ownerId: OWNER_ID, accountId: 'credit-card-account', name: 'Débito Roxo' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    expect(debitCardsRepository.items[0].accountId.toString()).toBe('account-1')
    expect(debitCardsRepository.items[0].name).toBe('Débito Nubank')
  })

  it('deve responder ResourceNotFoundError ao vincular uma conta inexistente', async () => {
    const result = await sut.execute({ debitCardId: 'card-1', ownerId: OWNER_ID, accountId: 'conta-inexistente' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(debitCardsRepository.items[0].accountId.toString()).toBe('account-1')
  })

  it('deve responder como inexistente a conta de outro usuário ao vinculá-la (RN-0010, RN-0011)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-b'), name: 'C6' }, new UniqueEntityID('other-account')))

    const result = await sut.execute({ debitCardId: 'card-1', ownerId: OWNER_ID, accountId: 'other-account' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(debitCardsRepository.items[0].accountId.toString()).toBe('account-1')
  })

  it('deve aceitar trocar só a caixa do nome do próprio cartão de débito (RN-0139)', async () => {
    const result = await sut.execute({ debitCardId: 'card-1', ownerId: OWNER_ID, name: 'DÉBITO NUBANK' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items[0].name).toBe('DÉBITO NUBANK')
  })

  it('deve responder DebitCardNameAlreadyInUseError quando outro cartão de débito do usuário já tem o nome em outra caixa (RN-0139)', async () => {
    await debitCardsRepository.create(makeDebitCard({ ownerId, name: 'Débito Inter' }))

    const result = await sut.execute({ debitCardId: 'card-1', ownerId: OWNER_ID, name: 'débito inter', accountId: 'account-2' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(DebitCardNameAlreadyInUseError)
    expect(debitCardsRepository.items[0].name).toBe('Débito Nubank')
    expect(debitCardsRepository.items[0].accountId.toString()).toBe('account-1')
  })

  it('deve aceitar o nome de um cartão de débito de outro usuário (RN-0010, RN-0139)', async () => {
    await debitCardsRepository.create(makeDebitCard({ ownerId: new UniqueEntityID('owner-b'), name: 'Débito Inter' }))

    const result = await sut.execute({ debitCardId: 'card-1', ownerId: OWNER_ID, name: 'Débito Inter' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items[0].name).toBe('Débito Inter')
  })

  it('deve lançar InvariantError quando o nome novo é vazio (RN-0027)', async () => {
    const execution = sut.execute({ debitCardId: 'card-1', ownerId: OWNER_ID, name: ' ' })

    await expect(execution).rejects.toThrow(InvariantError)
    expect(debitCardsRepository.items[0].name).toBe('Débito Nubank')
  })

  it('deve responder ResourceNotFoundError quando o cartão de débito não existe', async () => {
    const result = await sut.execute({ debitCardId: 'card-inexistente', ownerId: OWNER_ID, name: 'Débito Roxo' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder como inexistente o cartão de débito de outro usuário e não alterá-lo (RN-0010, RN-0011)', async () => {
    const result = await sut.execute({ debitCardId: 'card-1', ownerId: 'owner-b', name: 'Débito Roxo' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(debitCardsRepository.items[0].name).toBe('Débito Nubank')
  })
})
