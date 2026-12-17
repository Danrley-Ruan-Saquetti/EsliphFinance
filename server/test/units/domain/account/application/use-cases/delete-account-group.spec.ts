import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { DeleteAccountGroupUseCase } from '@domain/account/application/use-cases/delete-account-group'
import { AccountGroupHasAccountsError } from '@domain/account/application/use-cases/errors/account-group-has-accounts-error'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { makeAccount } from '@tests/factories/make-account'
import { makeAccountGroup } from '@tests/factories/make-account-group'

let accountGroupsRepository: InMemoryAccountGroupsRepository
let accountsRepository: InMemoryAccountsRepository
let sut: DeleteAccountGroupUseCase

describe('Excluir grupo de contas', () => {
  beforeEach(async () => {
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    accountsRepository = new InMemoryAccountsRepository()
    sut = new DeleteAccountGroupUseCase(accountGroupsRepository, accountsRepository)

    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('group-1')))
  })

  it('deve remover o grupo sem contas do próprio usuário do repositório (RN-0010, RN-0017)', async () => {
    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(accountGroupsRepository.items).toHaveLength(0)
  })

  it('deve recusar a exclusão e manter o grupo quando ele possui uma conta (RN-0017)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-a'), groupId: new UniqueEntityID('group-1') }))

    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-a' })

    expect(accountGroupsRepository.items).toHaveLength(1)
    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(AccountGroupHasAccountsError)
    }
  })

  it('deve remover o grupo quando as contas do usuário estão em outro grupo (RN-0017)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-a'), groupId: new UniqueEntityID('group-2') }))

    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(accountGroupsRepository.items).toHaveLength(0)
  })

  it('deve responder ResourceNotFoundError para o grupo com contas de outro usuário, sem revelar o vínculo (RN-0011)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-a'), groupId: new UniqueEntityID('group-1') }))

    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError e manter o grupo de outro usuário (RN-0010, RN-0011)', async () => {
    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-b' })

    expect(accountGroupsRepository.items).toHaveLength(1)
    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError quando o grupo não existe', async () => {
    const result = await sut.execute({ accountGroupId: 'inexistente', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })
})
