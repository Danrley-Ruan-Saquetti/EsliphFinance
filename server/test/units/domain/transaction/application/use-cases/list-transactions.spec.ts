import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { ListTransactionsUseCase } from '@domain/transaction/application/use-cases/list-transactions'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { makeAccount } from '@tests/factories/make-account'
import { makeTransaction, makeTransfer } from '@tests/factories/make-transaction'

const ownerA = new UniqueEntityID('owner-a')
const ownerB = new UniqueEntityID('owner-b')
const accountA1 = new UniqueEntityID('account-a1')
const accountA2 = new UniqueEntityID('account-a2')
const accountB1 = new UniqueEntityID('account-b1')
const december = { from: LocalDate.parse('2026-12-01'), to: LocalDate.parse('2026-12-31') }

let transactionsRepository: InMemoryTransactionsRepository
let accountsRepository: InMemoryAccountsRepository
let sut: ListTransactionsUseCase

describe('Listar transações', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    accountsRepository = new InMemoryAccountsRepository()
    sut = new ListTransactionsUseCase(transactionsRepository, accountsRepository)

    await accountsRepository.create(makeAccount({ ownerId: ownerA }, accountA1))
    await accountsRepository.create(makeAccount({ ownerId: ownerA }, accountA2))
    await accountsRepository.create(makeAccount({ ownerId: ownerB }, accountB1))
  })

  it('deve listar só as transações do usuário, sem as de outro usuário (RN-0010, RN-0011)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, description: 'Minha' }))
    await transactionsRepository.create(makeTransaction({ ownerId: ownerB, accountId: accountB1, description: 'Alheia' }))

    const result = await sut.execute({ ownerId: 'owner-a', ...december })

    expect(result.isRight() && result.value.transactions.map(transaction => transaction.description)).toEqual(['Minha'])
  })

  it('deve listar só as transações com data dentro do intervalo, incluindo os dois extremos', async () => {
    for (const date of ['2026-11-30', '2026-12-01', '2026-12-15', '2026-12-31', '2027-01-01']) {
      await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, date: LocalDate.parse(date), description: date }))
    }

    const result = await sut.execute({ ownerId: 'owner-a', ...december })

    expect(result.isRight() && result.value.transactions.map(transaction => transaction.description)).toEqual(['2026-12-01', '2026-12-15', '2026-12-31'])
  })

  it('deve ordenar pela data, depois pela criação e depois pelo id', async () => {
    const createdAt = new Date('2026-12-17T10:00:00Z')

    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, date: LocalDate.parse('2026-12-20'), description: 'Dia 20' }))
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, date: LocalDate.parse('2026-12-05'), description: 'Dia 5, depois', createdAt: new Date('2026-12-17T11:00:00Z') }))
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, date: LocalDate.parse('2026-12-05'), description: 'Dia 5, id b', createdAt }, new UniqueEntityID('id-b')))
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, date: LocalDate.parse('2026-12-05'), description: 'Dia 5, id a', createdAt }, new UniqueEntityID('id-a')))

    const result = await sut.execute({ ownerId: 'owner-a', ...december })

    expect(result.isRight() && result.value.transactions.map(transaction => transaction.description)).toEqual(['Dia 5, id a', 'Dia 5, id b', 'Dia 5, depois', 'Dia 20'])
  })

  it('deve filtrar pela conta informada', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, description: 'Conta 1' }))
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA2, description: 'Conta 2' }))

    const result = await sut.execute({ ownerId: 'owner-a', accountId: 'account-a2', ...december })

    expect(result.isRight() && result.value.transactions.map(transaction => transaction.description)).toEqual(['Conta 2'])
  })

  it('deve listar a transferência no filtro pela conta de origem e pela conta de destino (RN-0044)', async () => {
    await transactionsRepository.create(makeTransfer({ ownerId: ownerA, accountId: accountA1, destinationAccountId: accountA2, description: 'Reserva' }))

    const byOrigin = await sut.execute({ ownerId: 'owner-a', accountId: 'account-a1', ...december })
    const byDestination = await sut.execute({ ownerId: 'owner-a', accountId: 'account-a2', ...december })

    expect(byOrigin.isRight() && byOrigin.value.transactions.map(transaction => transaction.description)).toEqual(['Reserva'])
    expect(byDestination.isRight() && byDestination.value.transactions.map(transaction => transaction.description)).toEqual(['Reserva'])
  })

  it('deve aplicar o filtro pela conta junto com o intervalo de datas', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA2, date: LocalDate.parse('2026-12-10'), description: 'No intervalo' }))
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA2, date: LocalDate.parse('2027-01-10'), description: 'Fora do intervalo' }))
    await transactionsRepository.create(makeTransaction({ ownerId: ownerA, accountId: accountA1, date: LocalDate.parse('2026-12-10'), description: 'Outra conta' }))

    const result = await sut.execute({ ownerId: 'owner-a', accountId: 'account-a2', ...december })

    expect(result.isRight() && result.value.transactions.map(transaction => transaction.description)).toEqual(['No intervalo'])
  })

  it('deve recusar com "não encontrada" o filtro pela conta de outro usuário (RN-0011)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId: ownerB, accountId: accountB1 }))

    const result = await sut.execute({ ownerId: 'owner-a', accountId: 'account-b1', ...december })

    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve recusar com "não encontrada" o filtro por conta inexistente', async () => {
    const result = await sut.execute({ ownerId: 'owner-a', accountId: 'missing-account', ...december })

    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder a lista vazia quando não há transação no intervalo', async () => {
    const result = await sut.execute({ ownerId: 'owner-a', ...december })

    expect(result.isRight() && result.value.transactions).toEqual([])
  })
})
