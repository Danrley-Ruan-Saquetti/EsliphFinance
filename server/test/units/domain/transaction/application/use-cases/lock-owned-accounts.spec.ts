import { describe, expect, it, vi } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { lockOwnedAccounts } from '@domain/transaction/application/use-cases/lock-owned-accounts'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { makeAccount } from '@tests/factories/make-account'

describe('lockOwnedAccounts', () => {
  it('deve travar em ordem e uma vez só as contas do usuário, sem travar a de outro nem a inexistente (RN-0010)', async () => {
    const ownerId = new UniqueEntityID('owner-a')
    const accountsRepository = new InMemoryAccountsRepository()

    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('account-1')))
    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('account-2')))
    await accountsRepository.create(makeAccount({}, new UniqueEntityID('other-account')))

    const lock = vi.spyOn(accountsRepository, 'findByIdForNoKeyUpdate')

    await lockOwnedAccounts(accountsRepository, 'owner-a', ['other-account', 'account-2', 'account-1', 'account-2', 'account-9'])

    expect(lock.mock.calls).toEqual([['account-1'], ['account-2']])
  })
})
