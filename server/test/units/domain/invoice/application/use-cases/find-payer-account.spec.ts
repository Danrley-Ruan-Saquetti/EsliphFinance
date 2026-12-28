import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { findPayerAccount } from '@domain/invoice/application/use-cases/find-payer-account'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'

const ownerId = new UniqueEntityID('owner-a')

let accountsRepository: InMemoryAccountsRepository

describe('Encontrar a Conta pagadora', () => {
  beforeEach(async () => {
    accountsRepository = new InMemoryAccountsRepository()

    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('checking')))
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card')))
  })

  it('deve devolver a Conta de grupo "Padrão" do usuário (RN-0056)', async () => {
    const result = await findPayerAccount(accountsRepository, 'checking', 'owner-a')

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.id.toString()).toBe('checking')
    }
  })

  it('deve recusar a Conta de cartão de crédito (RN-0056)', async () => {
    const result = await findPayerAccount(accountsRepository, 'credit-card', 'owner-a')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
  })

  it.each([
    ['checking', 'owner-b'],
    ['missing-account', 'owner-a'],
  ])('deve responder ResourceNotFoundError para a Conta %s pedida por %s (RN-0010, RN-0011)', async (accountId, requesterId) => {
    const result = await findPayerAccount(accountsRepository, accountId, requesterId)

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
