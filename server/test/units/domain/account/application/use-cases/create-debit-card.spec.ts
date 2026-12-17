import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { CreateDebitCardUseCase } from '@domain/account/application/use-cases/create-debit-card'
import { DebitCardNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/debit-card-name-already-in-use-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeDebitCard } from '@tests/factories/make-debit-card'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)

let debitCardsRepository: InMemoryDebitCardsRepository
let accountsRepository: InMemoryAccountsRepository
let sut: CreateDebitCardUseCase

describe('Cadastrar cartão de débito', () => {
  beforeEach(async () => {
    debitCardsRepository = new InMemoryDebitCardsRepository()
    accountsRepository = new InMemoryAccountsRepository()
    sut = new CreateDebitCardUseCase(debitCardsRepository, accountsRepository)

    await accountsRepository.create(makeAccount({ ownerId, name: 'Nubank' }, new UniqueEntityID('default-account')))
    await accountsRepository.create(makeCreditCardAccount({ ownerId, name: 'Nubank Cartão' }, new UniqueEntityID('credit-card-account')))
  })

  it('deve cadastrar o cartão de débito com o nome e a conta vinculada para o próprio usuário (RN-0010, RN-0027)', async () => {
    const result = await sut.execute({ ownerId: OWNER_ID, accountId: 'default-account', name: 'Débito Nubank' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items).toHaveLength(1)
    expect(debitCardsRepository.items[0].name).toBe('Débito Nubank')
    expect(debitCardsRepository.items[0].accountId.toString()).toBe('default-account')
    expect(debitCardsRepository.items[0].ownerId.toString()).toBe(OWNER_ID)
  })

  it('deve responder IncompatibleAccountGroupTypeError quando a conta vinculada é de grupo "Cartão de Crédito" (RN-0026)', async () => {
    const result = await sut.execute({ ownerId: OWNER_ID, accountId: 'credit-card-account', name: 'Débito Nubank' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    expect(debitCardsRepository.items).toHaveLength(0)
  })

  it('deve responder ResourceNotFoundError quando a conta vinculada não existe (RN-0027)', async () => {
    const result = await sut.execute({ ownerId: OWNER_ID, accountId: 'conta-inexistente', name: 'Débito Nubank' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(debitCardsRepository.items).toHaveLength(0)
  })

  it('deve responder como inexistente a conta vinculada de outro usuário (RN-0010, RN-0011)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-b'), name: 'Inter' }, new UniqueEntityID('other-account')))

    const result = await sut.execute({ ownerId: OWNER_ID, accountId: 'other-account', name: 'Débito Inter' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(debitCardsRepository.items).toHaveLength(0)
  })

  it('deve responder DebitCardNameAlreadyInUseError quando outro cartão de débito do usuário já tem o nome em outra caixa (RN-0139)', async () => {
    await debitCardsRepository.create(makeDebitCard({ ownerId, name: 'Débito Nubank' }))

    const result = await sut.execute({ ownerId: OWNER_ID, accountId: 'default-account', name: 'débito nubank' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(DebitCardNameAlreadyInUseError)
    expect(debitCardsRepository.items).toHaveLength(1)
  })

  it('deve aceitar o nome de um cartão de débito de outro usuário (RN-0010, RN-0139)', async () => {
    await debitCardsRepository.create(makeDebitCard({ ownerId: new UniqueEntityID('owner-b'), name: 'Débito Nubank' }))

    const result = await sut.execute({ ownerId: OWNER_ID, accountId: 'default-account', name: 'Débito Nubank' })

    expect(result.isRight()).toBe(true)
    expect(debitCardsRepository.items).toHaveLength(2)
  })

  it('deve aceitar o nome igual ao de uma conta do usuário (RN-0026, RN-0139)', async () => {
    const result = await sut.execute({ ownerId: OWNER_ID, accountId: 'default-account', name: 'Nubank' })

    expect(result.isRight()).toBe(true)
  })

  it('deve lançar InvariantError quando o nome é vazio (RN-0027)', async () => {
    const execution = sut.execute({ ownerId: OWNER_ID, accountId: 'default-account', name: ' ' })

    await expect(execution).rejects.toThrow(InvariantError)
    expect(debitCardsRepository.items).toHaveLength(0)
  })
})
