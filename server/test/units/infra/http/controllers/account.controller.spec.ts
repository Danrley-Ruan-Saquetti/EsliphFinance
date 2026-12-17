import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { Money } from '@core/value-objects/money'
import { CreateAccountUseCase } from '@domain/account/application/use-cases/create-account'
import { AccountNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/account-name-already-in-use-error'
import { GetAccountUseCase } from '@domain/account/application/use-cases/get-account'
import { ListAccountsUseCase } from '@domain/account/application/use-cases/list-accounts'
import { UpdateAccountUseCase } from '@domain/account/application/use-cases/update-account'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { AccountController } from '@infra/http/controllers/account.controller'
import { makeAccount } from '@tests/factories/make-account'
import { makeAccountGroup } from '@tests/factories/make-account-group'

const ownerA = new UniqueEntityID('owner-a')

let accountsRepository: InMemoryAccountsRepository
let accountGroupsRepository: InMemoryAccountGroupsRepository
let sut: AccountController

describe('AccountController', () => {
  beforeEach(async () => {
    accountsRepository = new InMemoryAccountsRepository()
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    sut = new AccountController(
      new CreateAccountUseCase(accountsRepository, accountGroupsRepository),
      new ListAccountsUseCase(accountsRepository),
      new GetAccountUseCase(accountsRepository),
      new UpdateAccountUseCase(accountsRepository, accountGroupsRepository),
    )

    await accountGroupsRepository.create(makeAccountGroup({ ownerId: ownerA }, new UniqueEntityID('group-1')))
  })

  describe('create', () => {
    it('deve responder a conta criada para o usuário do token (RN-0010)', async () => {
      const response = await sut.create({ groupId: 'group-1', name: 'Nubank', icon: 'bank', color: '#8a05be' }, { id: 'owner-a' })

      expect(response.account).toMatchObject({ groupId: 'group-1', name: 'Nubank', initialBalance: { amountInCents: 0 } })
      expect(accountsRepository.items[0].ownerId.toString()).toBe('owner-a')
    })

    it('deve lançar o erro do caso de uso quando o nome já está em uso (RN-0137)', async () => {
      const body = { groupId: 'group-1', name: 'nubank', icon: 'bank', color: '#8a05be' }

      await accountsRepository.create(makeAccount({ ownerId: ownerA, name: 'Nubank' }))

      await expect(sut.create(body, { id: 'owner-a' })).rejects.toBeInstanceOf(AccountNameAlreadyInUseError)
    })
  })

  describe('list', () => {
    it('deve responder as contas do usuário do token (RN-0011)', async () => {
      await accountsRepository.create(makeAccount({ ownerId: ownerA, name: 'Nubank' }))
      await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-b'), name: 'Inter' }))

      const response = await sut.list({ id: 'owner-a' })

      expect(response.accounts.map(account => account.name)).toEqual(['Nubank'])
    })
  })

  describe('get', () => {
    beforeEach(async () => {
      await accountsRepository.create(makeAccount({ ownerId: ownerA, name: 'Nubank' }, new UniqueEntityID('account-1')))
    })

    it('deve responder a conta do usuário do token (RN-0011)', async () => {
      const response = await sut.get('account-1', { id: 'owner-a' })

      expect(response.account).toMatchObject({ id: 'account-1', name: 'Nubank' })
    })

    it('deve lançar o erro do caso de uso quando a conta é de outro usuário (RN-0011)', async () => {
      await expect(sut.get('account-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('update', () => {
    beforeEach(async () => {
      await accountsRepository.create(makeAccount({ ownerId: ownerA, name: 'Nubank' }, new UniqueEntityID('account-1')))
    })

    it('deve responder a conta editada do usuário do token (RN-0011)', async () => {
      const response = await sut.update('account-1', { initialBalance: Money.fromCents(2500) }, { id: 'owner-a' })

      expect(response.account).toMatchObject({ name: 'Nubank', initialBalance: { amountInCents: 2500 } })
    })

    it('deve lançar o erro do caso de uso quando a conta é de outro usuário (RN-0011)', async () => {
      await expect(sut.update('account-1', { name: 'Outra' }, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })
})
