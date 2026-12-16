import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { GetAccountGroupUseCase } from '@domain/account/application/use-cases/get-account-group'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { GetAccountGroupController } from '@infra/http/controllers/get-account-group.controller'
import { makeAccountGroup } from '@tests/factories/make-account-group'

let accountGroupsRepository: InMemoryAccountGroupsRepository
let sut: GetAccountGroupController

describe('GetAccountGroupController', () => {
  beforeEach(() => {
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    sut = new GetAccountGroupController(new GetAccountGroupUseCase(accountGroupsRepository))
  })

  it('deve responder o grupo do usuário do token (RN-0011)', async () => {
    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a'), name: 'Bancos' }, new UniqueEntityID('group-1')))

    const response = await sut.handle('group-1', { id: 'owner-a' })

    expect(response.accountGroup).toMatchObject({ id: 'group-1', name: 'Bancos' })
  })

  it('deve lançar o erro do caso de uso quando o grupo é de outro usuário (RN-0011)', async () => {
    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a') }, new UniqueEntityID('group-1')))

    await expect(sut.handle('group-1', { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
  })
})
