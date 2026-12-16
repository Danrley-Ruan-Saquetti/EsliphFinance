import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UpdateAccountGroupUseCase } from '@domain/account/application/use-cases/update-account-group'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { UpdateAccountGroupController } from '@infra/http/controllers/update-account-group.controller'
import { makeAccountGroup } from '@tests/factories/make-account-group'

let accountGroupsRepository: InMemoryAccountGroupsRepository
let sut: UpdateAccountGroupController

describe('UpdateAccountGroupController', () => {
  beforeEach(async () => {
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    sut = new UpdateAccountGroupController(new UpdateAccountGroupUseCase(accountGroupsRepository))

    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a'), name: 'Bancos' }, new UniqueEntityID('group-1')))
  })

  it('deve responder o grupo editado do usuário do token (RN-0011)', async () => {
    const response = await sut.handle('group-1', { type: 'credit_card' }, { id: 'owner-a' })

    expect(response.accountGroup).toMatchObject({ name: 'Bancos', type: 'credit_card' })
  })

  it('deve lançar o erro do caso de uso quando o grupo é de outro usuário (RN-0011)', async () => {
    await expect(sut.handle('group-1', { name: 'Outro' }, { id: 'owner-b' })).rejects.toBeInstanceOf(ResourceNotFoundError)
  })
})
