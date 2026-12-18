import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { ArchivedCategoryError } from '@domain/category/application/use-cases/errors/archived-category-error'
import { IncompatibleCategoryNatureError } from '@domain/category/application/use-cases/errors/incompatible-category-nature-error'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { CreateTransactionRequest, CreateTransactionUseCase } from '@domain/transaction/application/use-cases/create-transaction'
import { TransactionOrigin } from '@domain/transaction/enterprise/entities/transaction-origin'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount } from '@tests/factories/make-account'
import { makeCategory } from '@tests/factories/make-category'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const otherOwnerId = new UniqueEntityID('owner-b')
const SAO_PAULO_NOON = new Date('2026-12-17T15:00:00Z')
const ARCHIVED_AT = new Date('2026-12-01T12:00:00Z')

let transactionsRepository: InMemoryTransactionsRepository
let accountsRepository: InMemoryAccountsRepository
let categoriesRepository: InMemoryCategoriesRepository
let usersRepository: InMemoryUsersRepository
let clock: FakeClock
let sut: CreateTransactionUseCase

describe('Criar transação', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    accountsRepository = new InMemoryAccountsRepository()
    categoriesRepository = new InMemoryCategoriesRepository()
    usersRepository = new InMemoryUsersRepository()
    clock = new FakeClock(SAO_PAULO_NOON)
    sut = new CreateTransactionUseCase(transactionsRepository, accountsRepository, categoriesRepository, usersRepository, clock)

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('account-1')))
    await categoriesRepository.create(makeCategory({ ownerId, nature: CategoryNature.Expense }, new UniqueEntityID('expense-category')))
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Salário', nature: CategoryNature.Income }, new UniqueEntityID('income-category')))
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Diversos', nature: CategoryNature.Both }, new UniqueEntityID('both-category')))
  })

  function request(override: Partial<CreateTransactionRequest> = {}): CreateTransactionRequest {
    return {
      ownerId: OWNER_ID,
      accountId: 'account-1',
      categoryId: 'expense-category',
      type: TransactionType.Expense,
      amount: Money.fromCents(4590),
      description: 'Almoço',
      date: LocalDate.parse('2026-12-10'),
      ...override,
    }
  }

  it('deve criar a transação com data, valor, descrição, conta, tipo e categoria do usuário (RN-0040, RN-0010)', async () => {
    const result = await sut.execute(request())

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items).toHaveLength(1)
    expect(transactionsRepository.items[0].ownerId.toString()).toBe(OWNER_ID)
    expect(transactionsRepository.items[0].accountId.toString()).toBe('account-1')
    expect(transactionsRepository.items[0].categoryId?.toString()).toBe('expense-category')
    expect(transactionsRepository.items[0].type).toBe(TransactionType.Expense)
    expect(transactionsRepository.items[0].description).toBe('Almoço')
    expect(transactionsRepository.items[0].date.toString()).toBe('2026-12-10')
  })

  it('deve criar a transação sem descrição (RN-0040)', async () => {
    await sut.execute(request({ description: undefined }))

    expect(transactionsRepository.items[0].description).toBeNull()
  })

  it('deve guardar o valor positivo em centavos, com o sinal vindo do tipo (RN-0041, RNF-0004)', async () => {
    await sut.execute(request({ amount: Money.fromCents(123456) }))

    expect(transactionsRepository.items[0].amount.amountInCents).toBe(123456)
    expect(transactionsRepository.items[0].type).toBe(TransactionType.Expense)
  })

  it.each([0, -1])('deve recusar o valor %i sem persistir a transação (RN-0041)', async amountInCents => {
    await expect(sut.execute(request({ amount: Money.fromCents(amountInCents) }))).rejects.toThrow(InvariantError)
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve definir a origem "Manual" (RN-0155, RN-0156)', async () => {
    await sut.execute(request())

    expect(transactionsRepository.items[0].origin).toBe(TransactionOrigin.Manual)
  })

  it('deve criar a receita com categoria de natureza "Receita" (RN-0042)', async () => {
    const result = await sut.execute(request({ type: TransactionType.Income, categoryId: 'income-category' }))

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items[0].type).toBe(TransactionType.Income)
  })

  it.each([TransactionType.Income, TransactionType.Expense] as const)('deve aceitar a categoria "Ambas" na transação do tipo "%s" (RN-0042)', async type => {
    const result = await sut.execute(request({ type, categoryId: 'both-category' }))

    expect(result.isRight()).toBe(true)
  })

  it.each([
    [TransactionType.Expense, 'income-category'],
    [TransactionType.Income, 'expense-category'],
  ] as const)('deve recusar a transação do tipo "%s" com a categoria de natureza incompatível (RN-0042)', async (type, categoryId) => {
    const result = await sut.execute(request({ type, categoryId }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleCategoryNatureError)
    }
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve criar como "Prevista" a transação com data futura (RN-0049, RN-0131)', async () => {
    await sut.execute(request({ date: LocalDate.parse('2026-12-18') }))

    expect(transactionsRepository.items[0].status).toBe(TransactionStatus.Planned)
  })

  it.each([
    ['de hoje', '2026-12-17'],
    ['passada', '2026-12-16'],
  ])('deve criar como "Efetivada" a transação com data %s (RN-0049)', async (_, date) => {
    await sut.execute(request({ date: LocalDate.parse(date) }))

    expect(transactionsRepository.items[0].status).toBe(TransactionStatus.Settled)
  })

  it.each([
    ['de hoje', '2026-12-17'],
    ['passada', '2026-12-16'],
  ])('deve criar como "Prevista" a transação com data %s quando o usuário configurou criar como prevista (RN-0130)', async (_, date) => {
    usersRepository.items[0].setCreatePastTransactionsAsPlanned(true)

    await sut.execute(request({ date: LocalDate.parse(date) }))

    expect(transactionsRepository.items[0].status).toBe(TransactionStatus.Planned)
  })

  it('deve considerar a data atual no fuso do usuário, e não em UTC (RN-0129)', async () => {
    clock.setNow(new Date('2026-12-18T01:30:00Z'))

    await sut.execute(request({ date: LocalDate.parse('2026-12-18') }))

    expect(transactionsRepository.items[0].status).toBe(TransactionStatus.Planned)
  })

  it('deve responder ResourceNotFoundError quando a conta não existe', async () => {
    const result = await sut.execute(request({ accountId: 'missing-account' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder como inexistente a conta de outro usuário (RN-0010, RN-0011)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: otherOwnerId }, new UniqueEntityID('account-b')))

    const result = await sut.execute(request({ accountId: 'account-b' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve responder ResourceNotFoundError quando a categoria não existe (RN-0042)', async () => {
    const result = await sut.execute(request({ categoryId: 'missing-category' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder como inexistente a categoria de outro usuário (RN-0010, RN-0011)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId: otherOwnerId }, new UniqueEntityID('category-b')))

    const result = await sut.execute(request({ categoryId: 'category-b' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve recusar a categoria arquivada, sem criar a transação (RN-0188)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Antiga', archivedAt: ARCHIVED_AT }, new UniqueEntityID('archived-category')))

    const result = await sut.execute(request({ categoryId: 'archived-category' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ArchivedCategoryError)
    }
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve recusar a subcategoria não arquivada de uma categoria arquivada (RN-0189)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Antiga', archivedAt: ARCHIVED_AT }, new UniqueEntityID('archived-category')))
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Feira', parentId: new UniqueEntityID('archived-category') }, new UniqueEntityID('subcategory')))

    const result = await sut.execute(request({ categoryId: 'subcategory' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ArchivedCategoryError)
    }
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await sut.execute(request({ ownerId: 'missing-user' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })
})
