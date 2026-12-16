import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { CreateAccountGroupUseCase } from '@domain/account/application/use-cases/create-account-group'
import { AccountGroupNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/account-group-name-already-in-use-error'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { CreateAccountGroupController } from '@infra/http/controllers/create-account-group.controller'
import { makeAccountGroup } from '@tests/factories/make-account-group'

let accountGroupsRepository: InMemoryAccountGroupsRepository
let sut: CreateAccountGroupController

describe('CreateAccountGroupController', () => {
  beforeEach(() => {
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    sut = new CreateAccountGroupController(new CreateAccountGroupUseCase(accountGroupsRepository))
  })

  it('deve responder o grupo criado para o usuário do token (RN-0010)', async () => {
    const response = await sut.handle({ name: 'Bancos' }, { id: 'owner-a' })

    expect(response.accountGroup).toMatchObject({ name: 'Bancos', type: 'default' })
    expect(accountGroupsRepository.items[0].ownerId.toString()).toBe('owner-a')
  })

  it('deve lançar o erro do caso de uso quando o nome já está em uso (RN-0138)', async () => {
    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a'), name: 'Bancos' }))

    await expect(sut.handle({ name: 'BANCOS' }, { id: 'owner-a' })).rejects.toBeInstanceOf(AccountGroupNameAlreadyInUseError)
  })
})
