import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { CreateAccountGroupUseCase } from '@domain/account/application/use-cases/create-account-group'
import { DeleteAccountGroupUseCase } from '@domain/account/application/use-cases/delete-account-group'
import { AccountGroupHasAccountsError } from '@domain/account/application/use-cases/errors/account-group-has-accounts-error'
import { AccountGroupNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/account-group-name-already-in-use-error'
import { GetAccountGroupUseCase } from '@domain/account/application/use-cases/get-account-group'
import { ListAccountGroupsUseCase } from '@domain/account/application/use-cases/list-account-groups'
import { UpdateAccountGroupUseCase } from '@domain/account/application/use-cases/update-account-group'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { AccountGroupController } from '@infra/http/controllers/account-group.controller'
import { makeAccount } from '@tests/factories/make-account'
import { makeAccountGroup } from '@tests/factories/make-account-group'

let accountGroupsRepository: InMemoryAccountGroupsRepository
let accountsRepository: InMemoryAccountsRepository
let sut: AccountGroupController

describe('AccountGroupController', () => {
  beforeEach(() => {
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    accountsRepository = new InMemoryAccountsRepository()
    sut = new AccountGroupController(
      new CreateAccountGroupUseCase(accountGroupsRepository),
      new ListAccountGroupsUseCase(accountGroupsRepository),
      new GetAccountGroupUseCase(accountGroupsRepository),
      new UpdateAccountGroupUseCase(accountGroupsRepository, accountsRepository),
      new DeleteAccountGroupUseCase(accountGroupsRepository, accountsRepository),
    )
  })

  describe('create', () => {
    it('deve responder o grupo criado para o usuário do token (RN-0010)', async () => {
      const response = await sut.create({ name: 'Bancos' }, { id: 'owner-a' })

      expect(response.accountGroup).toMatchObject({ name: 'Bancos', type: 'default' })
      expect(accountGroupsRepository.items[0].ownerId.toString()).toBe('owner-a')
    })

    it('deve lançar o erro do caso de uso quando o nome já está em uso (RN-0138)', async () => {
      await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a'), name: 'Bancos' }))

      await expect(sut.create({ name: 'BANCOS' }, { id: 'owner-a' })).rejects.toBeInstanceOf(AccountGroupNameAlreadyInUseError)
    })
  })

  describe('list', () => {
    it('deve responder os grupos do usuário do token (RN-0011)', async () => {
      await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a'), name: 'Bancos' }))
      await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-b'), name: 'Corretoras' }))

      const response = await sut.list({ id: 'owner-a' })

      expect(response.accountGroups.map(accountGroup => accountGroup.name)).toEqual(['Bancos'])
    })
  })

  describe('get', () => {
    it('deve responder o grupo do usuário do token (RN-0011)', async () => {
      await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a'), name: 'Bancos' }, new UniqueEntityID('group-1')))

      const response = await sut.get('group-1', { id: 'owner-a' })

      expect(response.accountGroup).toMatchObject({ id: 'group-1', name: 'Bancos' })
    })

    it('deve lançar o erro do caso de uso quando o grupo é de outro usuário (RN-0011)', async () => {
      await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('group-1')))

      await expect(sut.get('group-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })
  })

  describe('update', () => {
    beforeEach(async () => {
      await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a'), name: 'Bancos' }, new UniqueEntityID('group-1')))
    })

    it('deve responder o grupo editado do usuário do token (RN-0011)', async () => {
      const response = await sut.update('group-1', { type: 'credit_card' }, { id: 'owner-a' })

      expect(response.accountGroup).toMatchObject({ name: 'Bancos', type: 'credit_card' })
    })

    it('deve lançar o erro do caso de uso quando o grupo é de outro usuário (RN-0011)', async () => {
      await expect(sut.update('group-1', { name: 'Outro' }, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })

    it('deve lançar o erro do caso de uso quando o tipo muda e o grupo possui contas (RN-0085)', async () => {
      await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-a'), groupId: new UniqueEntityID('group-1') }))

      await expect(sut.update('group-1', { type: 'credit_card' }, { id: 'owner-a' })).rejects.toBeInstanceOf(AccountGroupHasAccountsError)
    })
  })

  describe('delete', () => {
    beforeEach(async () => {
      await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('group-1')))
    })

    it('deve excluir o grupo do usuário do token (RN-0011)', async () => {
      await sut.delete('group-1', { id: 'owner-a' })

      expect(accountGroupsRepository.items).toHaveLength(0)
    })

    it('deve lançar o erro do caso de uso quando o grupo é de outro usuário (RN-0011)', async () => {
      await expect(sut.delete('group-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
    })

    it('deve lançar o erro do caso de uso quando o grupo possui contas (RN-0017)', async () => {
      await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-a'), groupId: new UniqueEntityID('group-1') }))

      await expect(sut.delete('group-1', { id: 'owner-a' })).rejects.toBeInstanceOf(AccountGroupHasAccountsError)
    })
  })
})
