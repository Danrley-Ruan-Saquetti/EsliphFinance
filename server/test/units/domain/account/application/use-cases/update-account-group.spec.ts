import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { AccountGroupHasAccountsError } from '@domain/account/application/use-cases/errors/account-group-has-accounts-error'
import { AccountGroupNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/account-group-name-already-in-use-error'
import { UpdateAccountGroupUseCase } from '@domain/account/application/use-cases/update-account-group'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { makeAccount } from '@tests/factories/make-account'
import { makeAccountGroup } from '@tests/factories/make-account-group'

let accountGroupsRepository: InMemoryAccountGroupsRepository
let accountsRepository: InMemoryAccountsRepository
let sut: UpdateAccountGroupUseCase

describe('Editar grupo de contas', () => {
  beforeEach(async () => {
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    accountsRepository = new InMemoryAccountsRepository()
    sut = new UpdateAccountGroupUseCase(accountGroupsRepository, accountsRepository)

    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a'), name: 'Bancos' }, new UniqueEntityID('group-1')))
  })

  it('deve trocar o nome e o tipo do grupo sem contas do próprio usuário (RN-0015, RN-0016, RN-0085)', async () => {
    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-a', name: 'Cartões', type: AccountGroupType.CreditCard })

    expect(result.isRight()).toBe(true)
    expect(accountGroupsRepository.items[0].name).toBe('Cartões')
    expect(accountGroupsRepository.items[0].type).toBe(AccountGroupType.CreditCard)
  })

  it('deve manter o que não foi informado', async () => {
    await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-a', type: AccountGroupType.CreditCard })

    expect(accountGroupsRepository.items[0].name).toBe('Bancos')
  })

  it('deve recusar a troca de tipo quando o grupo possui uma conta, sem alterar o nome nem o tipo (RN-0085)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-a'), groupId: new UniqueEntityID('group-1') }))

    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-a', name: 'Cartões', type: AccountGroupType.CreditCard })

    expect(accountGroupsRepository.items[0].name).toBe('Bancos')
    expect(accountGroupsRepository.items[0].type).toBe(AccountGroupType.Default)
    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(AccountGroupHasAccountsError)
    }
  })

  it('deve trocar o nome do grupo com contas quando o tipo informado é o atual (RN-0085)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-a'), groupId: new UniqueEntityID('group-1') }))

    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-a', name: 'Corretoras', type: AccountGroupType.Default })

    expect(result.isRight()).toBe(true)
    expect(accountGroupsRepository.items[0].name).toBe('Corretoras')
  })

  it('deve trocar o tipo quando as contas do usuário estão em outro grupo (RN-0085)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-a'), groupId: new UniqueEntityID('group-2') }))

    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-a', type: AccountGroupType.CreditCard })

    expect(result.isRight()).toBe(true)
    expect(accountGroupsRepository.items[0].type).toBe(AccountGroupType.CreditCard)
  })

  it('deve aceitar o próprio nome com outra combinação de maiúsculas (RN-0138)', async () => {
    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-a', name: 'BANCOS' })

    expect(result.isRight()).toBe(true)
    expect(accountGroupsRepository.items[0].name).toBe('BANCOS')
  })

  it('deve recusar o nome de outro grupo do usuário sem distinguir maiúsculas (RN-0138)', async () => {
    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a'), name: 'Corretoras' }))

    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-a', name: 'corretoras' })

    expect(accountGroupsRepository.items[0].name).toBe('Bancos')
    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(AccountGroupNameAlreadyInUseError)
    }
  })

  it('deve aceitar o nome de um grupo de outro usuário (RN-0138, RN-0011)', async () => {
    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-b'), name: 'Corretoras' }))

    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-a', name: 'Corretoras' })

    expect(result.isRight()).toBe(true)
  })

  it('deve responder ResourceNotFoundError e não alterar o grupo de outro usuário (RN-0010, RN-0011)', async () => {
    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-b', name: 'Invadido' })

    expect(accountGroupsRepository.items[0].name).toBe('Bancos')
    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError quando o grupo não existe', async () => {
    const result = await sut.execute({ accountGroupId: 'inexistente', ownerId: 'owner-a', name: 'Outro' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve lançar InvariantError quando o nome novo é vazio (RN-0016)', async () => {
    await expect(sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-a', name: '  ' })).rejects.toThrow(InvariantError)
  })
})
