import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { DeleteAccountGroupUseCase } from '@domain/account/application/use-cases/delete-account-group'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { makeAccountGroup } from '@tests/factories/make-account-group'

let accountGroupsRepository: InMemoryAccountGroupsRepository
let sut: DeleteAccountGroupUseCase

describe('Excluir grupo de contas', () => {
  beforeEach(async () => {
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    sut = new DeleteAccountGroupUseCase(accountGroupsRepository)

    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('group-1')))
  })

  it('deve remover o grupo do próprio usuário do repositório (RN-0010)', async () => {
    const result = await sut.execute({ accountGroupId: 'group-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(accountGroupsRepository.items).toHaveLength(0)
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
