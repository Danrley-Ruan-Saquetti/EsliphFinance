import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { ArchivedAccountError } from '@domain/account/application/use-cases/errors/archived-account-error'
import { lockActiveAccounts } from '@domain/transaction/application/use-cases/lock-active-accounts'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { makeAccount } from '@tests/factories/make-account'

let accountsRepository: InMemoryAccountsRepository

describe('lockActiveAccounts', () => {
  beforeEach(async () => {
    accountsRepository = new InMemoryAccountsRepository()

    await accountsRepository.create(makeAccount({}, new UniqueEntityID('account-1')))
    await accountsRepository.create(makeAccount({ archivedAt: new Date('2026-12-01T12:00:00Z') }, new UniqueEntityID('account-2')))
  })

  it('deve aceitar as contas ativas (RN-0188)', async () => {
    expect(await lockActiveAccounts(accountsRepository, ['account-1'])).toBeNull()
  })

  it('deve devolver ArchivedAccountError quando uma das contas está arquivada (RN-0188)', async () => {
    expect(await lockActiveAccounts(accountsRepository, ['account-1', 'account-2'])).toBeInstanceOf(ArchivedAccountError)
  })

  it('deve devolver ResourceNotFoundError quando a conta foi excluída antes da trava', async () => {
    expect(await lockActiveAccounts(accountsRepository, ['account-1', 'account-excluida'])).toBeInstanceOf(ResourceNotFoundError)
  })
})
