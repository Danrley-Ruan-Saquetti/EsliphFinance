import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { CreateAccountGroupUseCase } from '@domain/account/application/use-cases/create-account-group'
import { AccountGroupNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/account-group-name-already-in-use-error'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { makeAccountGroup } from '@tests/factories/make-account-group'

let accountGroupsRepository: InMemoryAccountGroupsRepository
let sut: CreateAccountGroupUseCase

describe('Criar grupo de contas', () => {
  beforeEach(() => {
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    sut = new CreateAccountGroupUseCase(accountGroupsRepository)
  })

  it('deve criar o grupo do usuário e persisti-lo no repositório (RN-0010, RN-0016)', async () => {
    const result = await sut.execute({ ownerId: 'owner-a', name: 'Cartões', type: AccountGroupType.CreditCard })

    expect(result.isRight()).toBe(true)
    expect(accountGroupsRepository.items).toHaveLength(1)
    expect(accountGroupsRepository.items[0].ownerId.toString()).toBe('owner-a')
    expect(accountGroupsRepository.items[0].name).toBe('Cartões')
    expect(accountGroupsRepository.items[0].type).toBe(AccountGroupType.CreditCard)
  })

  it('deve criar o grupo do tipo "Padrão" quando o tipo não é informado (RN-0016)', async () => {
    await sut.execute({ ownerId: 'owner-a', name: 'Bancos' })

    expect(accountGroupsRepository.items[0].type).toBe(AccountGroupType.Default)
  })

  it('deve recusar o nome que só difere em maiúsculas de outro grupo do usuário (RN-0138)', async () => {
    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a'), name: 'Bancos' }))

    const result = await sut.execute({ ownerId: 'owner-a', name: 'bancos' })

    expect(accountGroupsRepository.items).toHaveLength(1)
    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(AccountGroupNameAlreadyInUseError)
    }
  })

  it('deve aceitar o nome que já existe em grupo de outro usuário (RN-0138, RN-0011)', async () => {
    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-b'), name: 'Bancos' }))

    const result = await sut.execute({ ownerId: 'owner-a', name: 'Bancos' })

    expect(result.isRight()).toBe(true)
    expect(accountGroupsRepository.items).toHaveLength(2)
  })

  it('deve lançar InvariantError quando o nome é vazio (RN-0016)', async () => {
    await expect(sut.execute({ ownerId: 'owner-a', name: '  ' })).rejects.toThrow(InvariantError)
  })
})
