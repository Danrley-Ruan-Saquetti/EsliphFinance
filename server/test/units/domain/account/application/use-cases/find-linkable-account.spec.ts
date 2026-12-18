import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { findLinkableAccount } from '@domain/account/application/use-cases/find-linkable-account'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)

let accountsRepository: InMemoryAccountsRepository

describe('findLinkableAccount', () => {
  beforeEach(() => {
    accountsRepository = new InMemoryAccountsRepository()
  })

  it('deve devolver a conta do usuário de grupo "Padrão" (RN-0026)', async () => {
    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('account-1')))

    const result = await findLinkableAccount(accountsRepository, 'account-1', OWNER_ID)

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.id.toString()).toBe('account-1')
    }
  })

  it('deve recusar a conta de grupo de cartão de crédito (RN-0026)', async () => {
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('card-account')))

    const result = await findLinkableAccount(accountsRepository, 'card-account', OWNER_ID)

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    }
  })

  it('deve responder como inexistente a conta de outro usuário (RN-0010, RN-0011)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-b') }, new UniqueEntityID('account-b')))

    const result = await findLinkableAccount(accountsRepository, 'account-b', OWNER_ID)

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError quando a conta não existe', async () => {
    const result = await findLinkableAccount(accountsRepository, 'missing-account', OWNER_ID)

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })
})
