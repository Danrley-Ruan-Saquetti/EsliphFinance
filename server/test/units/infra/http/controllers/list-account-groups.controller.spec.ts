import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ListAccountGroupsUseCase } from '@domain/account/application/use-cases/list-account-groups'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { ListAccountGroupsController } from '@infra/http/controllers/list-account-groups.controller'
import { makeAccountGroup } from '@tests/factories/make-account-group'

let accountGroupsRepository: InMemoryAccountGroupsRepository
let sut: ListAccountGroupsController

describe('ListAccountGroupsController', () => {
  beforeEach(() => {
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    sut = new ListAccountGroupsController(new ListAccountGroupsUseCase(accountGroupsRepository))
  })

  it('deve responder os grupos do usuário do token (RN-0011)', async () => {
    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a'), name: 'Bancos' }))
    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-b'), name: 'Corretoras' }))

    const response = await sut.handle({ id: 'owner-a' })

    expect(response.accountGroups.map(accountGroup => accountGroup.name)).toEqual(['Bancos'])
  })
})
