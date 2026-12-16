import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { DeleteAccountGroupUseCase } from '@domain/account/application/use-cases/delete-account-group'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { DeleteAccountGroupController } from '@infra/http/controllers/delete-account-group.controller'
import { makeAccountGroup } from '@tests/factories/make-account-group'

let accountGroupsRepository: InMemoryAccountGroupsRepository
let sut: DeleteAccountGroupController

describe('DeleteAccountGroupController', () => {
  beforeEach(async () => {
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    sut = new DeleteAccountGroupController(new DeleteAccountGroupUseCase(accountGroupsRepository))

    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('group-1')))
  })

  it('deve excluir o grupo do usuário do token (RN-0011)', async () => {
    await sut.handle('group-1', { id: 'owner-a' })

    expect(accountGroupsRepository.items).toHaveLength(0)
  })

  it('deve lançar o erro do caso de uso quando o grupo é de outro usuário (RN-0011)', async () => {
    await expect(sut.handle('group-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
  })
})
