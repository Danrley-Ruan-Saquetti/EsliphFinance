import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ListAccountGroupsUseCase } from '@domain/account/application/use-cases/list-account-groups'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { makeAccountGroup } from '@tests/factories/make-account-group'

let accountGroupsRepository: InMemoryAccountGroupsRepository
let sut: ListAccountGroupsUseCase

describe('Listar grupos de contas', () => {
  beforeEach(() => {
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    sut = new ListAccountGroupsUseCase(accountGroupsRepository)
  })

  it('deve listar só os grupos do usuário (RN-0010, RN-0011)', async () => {
    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-a'), name: 'Bancos' }))
    await accountGroupsRepository.create(makeAccountGroup({ ownerId: new UniqueEntityID('owner-b'), name: 'Corretoras' }))

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.accountGroups.map(accountGroup => accountGroup.name)).toEqual(['Bancos'])
  })

  it('deve listar os grupos na ordem de criação, desempatando pelo id', async () => {
    const ownerId = new UniqueEntityID('owner-a')

    await accountGroupsRepository.create(makeAccountGroup({ ownerId, name: 'Terceiro', createdAt: new Date('2026-12-03T00:00:00Z') }))
    await accountGroupsRepository.create(makeAccountGroup({ ownerId, name: 'Segundo', createdAt: new Date('2026-12-01T00:00:00Z') }, new UniqueEntityID('b')))
    await accountGroupsRepository.create(makeAccountGroup({ ownerId, name: 'Primeiro', createdAt: new Date('2026-12-01T00:00:00Z') }, new UniqueEntityID('a')))

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.accountGroups.map(accountGroup => accountGroup.name)).toEqual(['Primeiro', 'Segundo', 'Terceiro'])
  })

  it('deve devolver lista vazia quando o usuário não tem grupos', async () => {
    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.accountGroups).toEqual([])
  })
})
