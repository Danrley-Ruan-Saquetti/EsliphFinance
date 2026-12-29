import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ListAccountsUseCase } from '@domain/account/application/use-cases/list-accounts'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { makeAccount } from '@tests/factories/make-account'

const ownerId = new UniqueEntityID('owner-a')
const ARCHIVED_AT = new Date('2026-12-01T12:00:00Z')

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

  it('deve omitir as contas arquivadas quando só os itens selecionáveis são pedidos (RN-0025)', async () => {
    await accountsRepository.create(makeAccount({ ownerId, name: 'Em uso' }))
    await accountsRepository.create(makeAccount({ ownerId, name: 'Fora de uso', archivedAt: ARCHIVED_AT }))

    const result = await sut.execute({ ownerId: 'owner-a', selectable: true })

    expect(result.value.accounts.map(account => account.name)).toEqual(['Em uso'])
  })

  it('deve trazer também as contas arquivadas quando o filtro não é pedido (RN-0025)', async () => {
    await accountsRepository.create(makeAccount({ ownerId, name: 'Fora de uso', archivedAt: ARCHIVED_AT }))

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.accounts.map(account => account.name)).toEqual(['Fora de uso'])
  })

  it('deve voltar a trazer a conta desarquivada entre os itens selecionáveis (RN-0106)', async () => {
    const account = makeAccount({ ownerId, name: 'De volta', archivedAt: ARCHIVED_AT })

    account.unarchive()
    await accountsRepository.create(account)

    const result = await sut.execute({ ownerId: 'owner-a', selectable: true })

    expect(result.value.accounts.map(account => account.name)).toEqual(['De volta'])
  })
})
