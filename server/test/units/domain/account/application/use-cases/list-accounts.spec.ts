import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ListAccountsUseCase } from '@domain/account/application/use-cases/list-accounts'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { makeAccount } from '@tests/factories/make-account'

const ownerId = new UniqueEntityID('owner-a')

let accountsRepository: InMemoryAccountsRepository
let sut: ListAccountsUseCase

describe('Listar contas', () => {
  beforeEach(() => {
    accountsRepository = new InMemoryAccountsRepository()
    sut = new ListAccountsUseCase(accountsRepository)
  })

  it('deve listar só as contas do usuário, por ordem de criação (RN-0010, RN-0011)', async () => {
    await accountsRepository.create(makeAccount({ ownerId, name: 'Inter', createdAt: new Date('2026-12-02T00:00:00Z') }))
    await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-b'), name: 'Alheia' }))
    await accountsRepository.create(makeAccount({ ownerId, name: 'Nubank', createdAt: new Date('2026-12-01T00:00:00Z') }))

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.accounts.map(account => account.name)).toEqual(['Nubank', 'Inter'])
  })

  it('deve desempatar pelo id as contas criadas no mesmo instante', async () => {
    const createdAt = new Date('2026-12-01T00:00:00Z')

    await accountsRepository.create(makeAccount({ ownerId, name: 'B', createdAt }, new UniqueEntityID('id-b')))
    await accountsRepository.create(makeAccount({ ownerId, name: 'A', createdAt }, new UniqueEntityID('id-a')))

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.accounts.map(account => account.name)).toEqual(['A', 'B'])
  })
})
