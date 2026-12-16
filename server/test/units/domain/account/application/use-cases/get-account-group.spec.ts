import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { GetAccountGroupUseCase } from '@domain/account/application/use-cases/get-account-group'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { makeAccountGroup } from '@tests/factories/make-account-group'

let accountGroupsRepository: InMemoryAccountGroupsRepository
let sut: GetAccountGroupUseCase

describe('Consultar grupo de contas', () => {
  beforeEach(() => {
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    sut = new GetAccountGroupUseCase(accountGroupsRepository)
  })

  it('deve devolver o grupo do próprio usuário (RN-0010)', async () => {
    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a'), name: 'Bancos' }, new UniqueEntityID('group-1')))

    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.accountGroup.name).toBe('Bancos')
    }
  })

  it('deve responder ResourceNotFoundError quando o grupo é de outro usuário (RN-0010, RN-0011)', async () => {
    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('group-1')))

    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-b' })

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
