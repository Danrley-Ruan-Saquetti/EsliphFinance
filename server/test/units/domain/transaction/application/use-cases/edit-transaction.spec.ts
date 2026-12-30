import { beforeEach, describe, expect, it, vi } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { ArchivedAccountError } from '@domain/account/application/use-cases/errors/archived-account-error'
import { ArchivedDebitCardError } from '@domain/account/application/use-cases/errors/archived-debit-card-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { ArchivedCategoryError } from '@domain/category/application/use-cases/errors/archived-category-error'
import { IncompatibleCategoryNatureError } from '@domain/category/application/use-cases/errors/incompatible-category-nature-error'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { SeriesEditor } from '@domain/transaction/application/services/series-editor'
import { TransactionEditor } from '@domain/transaction/application/services/transaction-editor'
import { EditTransactionRequest, EditTransactionUseCase } from '@domain/transaction/application/use-cases/edit-transaction'
import { IncompatibleDebitCardError } from '@domain/transaction/application/use-cases/errors/incompatible-debit-card-error'
import { IncompatibleTransactionFieldError } from '@domain/transaction/application/use-cases/errors/incompatible-transaction-field-error'
import { RefundsExceedTransactionAmountError } from '@domain/transaction/application/use-cases/errors/refunds-exceed-transaction-amount-error'
import { SettledTransactionWithFutureDateError } from '@domain/transaction/application/use-cases/errors/settled-transaction-with-future-date-error'
import { TransactionTypeChangeNotAllowedError } from '@domain/transaction/application/use-cases/errors/transaction-type-change-not-allowed-error'
import { TransferSameAccountError } from '@domain/transaction/application/use-cases/errors/transfer-same-account-error'
import { RecurrenceEditScope } from '@domain/transaction/enterprise/entities/recurrence-edit-scope'
import { TransactionOrigin } from '@domain/transaction/enterprise/entities/transaction-origin'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeCategory } from '@tests/factories/make-category'
import { makeDebitCard } from '@tests/factories/make-debit-card'
import { makeRefund } from '@tests/factories/make-refund'
import { makeTag } from '@tests/factories/make-tag'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeTransaction, makeTransfer } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const otherOwnerId = new UniqueEntityID('owner-b')
const SAO_PAULO_NOON = new Date('2026-12-17T15:00:00Z')
const ARCHIVED_AT = new Date('2026-12-01T12:00:00Z')

let transactionsRepository: InMemoryTransactionsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let accountsRepository: InMemoryAccountsRepository
let categoriesRepository: InMemoryCategoriesRepository
let debitCardsRepository: InMemoryDebitCardsRepository
let usersRepository: InMemoryUsersRepository
let invoicesRepository: InMemoryInvoicesRepository
let refundsRepository: InMemoryRefundsRepository
let tagsRepository: InMemoryTagsRepository
let clock: FakeClock
let sut: EditTransactionUseCase

describe('Editar transação', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    accountsRepository = new InMemoryAccountsRepository()
    categoriesRepository = new InMemoryCategoriesRepository()
    debitCardsRepository = new InMemoryDebitCardsRepository()
    usersRepository = new InMemoryUsersRepository()
    invoicesRepository = new InMemoryInvoicesRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    tagsRepository = new InMemoryTagsRepository()
    clock = new FakeClock(SAO_PAULO_NOON)

    const transactionEditor = new TransactionEditor(
      accountsRepository,
      categoriesRepository,
      debitCardsRepository,
      usersRepository,
      clock,
      invoicesRepository,
      refundsRepository,
      tagsRepository,
    )
    const seriesEditor = new SeriesEditor(transactionsRepository, recurrencesRepository, accountsRepository, transactionEditor)

    sut = new EditTransactionUseCase(transactionsRepository, transactionEditor, seriesEditor, new InMemoryUnitOfWork())

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('account-1')))
    await accountsRepository.create(makeAccount({ ownerId, name: 'Inter' }, new UniqueEntityID('account-2')))
    await categoriesRepository.create(makeCategory({ ownerId, nature: CategoryNature.Expense }, new UniqueEntityID('expense-category')))
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Salário', nature: CategoryNature.Income }, new UniqueEntityID('income-category')))
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Diversos', nature: CategoryNature.Both }, new UniqueEntityID('both-category')))
    await debitCardsRepository.create(makeDebitCard({ ownerId, accountId: new UniqueEntityID('account-1') }, new UniqueEntityID('debit-card-1')))
    await debitCardsRepository.create(makeDebitCard({ ownerId, accountId: new UniqueEntityID('account-2'), name: 'Débito Inter' }, new UniqueEntityID('debit-card-2')))
    await tagsRepository.create(makeTag({ ownerId, name: 'Viagem' }, new UniqueEntityID('tag-1')))
    await tagsRepository.create(makeTag({ ownerId, name: 'Trabalho' }, new UniqueEntityID('tag-2')))
    await tagsRepository.create(makeTag({ ownerId: otherOwnerId, name: 'Alheia' }, new UniqueEntityID('other-tag')))
    await transactionsRepository.create(
      makeTransaction(
        {
          ownerId,
          accountId: new UniqueEntityID('account-1'),
          categoryId: new UniqueEntityID('expense-category'),
          type: TransactionType.Expense,
          amount: Money.fromCents(4590),
          description: 'Almoço',
          date: LocalDate.parse('2026-12-10'),
          status: TransactionStatus.Settled,
        },
        new UniqueEntityID('transaction-1'),
      ),
    )
  })

  function request(override: Partial<EditTransactionRequest> = {}): EditTransactionRequest {
    return { transactionId: 'transaction-1', ownerId: OWNER_ID, ...override }
  }

  async function addTransfer(): Promise<void> {
    await transactionsRepository.create(
      makeTransfer(
        { ownerId, accountId: new UniqueEntityID('account-1'), destinationAccountId: new UniqueEntityID('account-2') },
        new UniqueEntityID('transfer-1'),
      ),
    )
  }

  function storedTransaction() {
    return transactionsRepository.items[0]
  }

  it('deve alterar a conta, o valor, a descrição e a data da transação do usuário (RN-0040, RN-0010)', async () => {
    const result = await sut.execute(
      request({ accountId: 'account-2', amount: Money.fromCents(9900), description: 'Jantar', date: LocalDate.parse('2026-12-11') }),
    )

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().accountId.toString()).toBe('account-2')
    expect(storedTransaction().amount.amountInCents).toBe(9900)
    expect(storedTransaction().description).toBe('Jantar')
    expect(storedTransaction().date.toString()).toBe('2026-12-11')
  })

  it('deve manter os campos não informados', async () => {
    await sut.execute(request({ amount: Money.fromCents(100) }))

    expect(storedTransaction().accountId.toString()).toBe('account-1')
    expect(storedTransaction().categoryId?.toString()).toBe('expense-category')
    expect(storedTransaction().type).toBe(TransactionType.Expense)
    expect(storedTransaction().description).toBe('Almoço')
    expect(storedTransaction().date.toString()).toBe('2026-12-10')
  })

  it('deve remover a descrição quando ela é informada como nula (RN-0040)', async () => {
    await sut.execute(request({ description: null }))

    expect(storedTransaction().description).toBeNull()
  })

  it.each([0, -1])('deve recusar o valor %i sem alterar a transação (RN-0041)', async amountInCents => {
    await expect(sut.execute(request({ amount: Money.fromCents(amountInCents) }))).rejects.toThrow(InvariantError)
    expect(storedTransaction().amount.amountInCents).toBe(4590)
  })

  it('deve aceitar o valor de um centavo (RN-0041)', async () => {
    const result = await sut.execute(request({ amount: Money.fromCents(1) }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().amount.amountInCents).toBe(1)
  })

  it('deve trocar "Despesa" por "Receita" com uma categoria de natureza "Receita" (RN-0042)', async () => {
    const result = await sut.execute(request({ type: TransactionType.Income, categoryId: 'income-category' }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().type).toBe(TransactionType.Income)
    expect(storedTransaction().categoryId?.toString()).toBe('income-category')
  })

  it('deve trocar "Receita" por "Despesa" (RN-0089)', async () => {
    await transactionsRepository.create(
      makeTransaction({ ownerId, type: TransactionType.Income, categoryId: new UniqueEntityID('income-category') }, new UniqueEntityID('income-1')),
    )

    const result = await sut.execute(request({ transactionId: 'income-1', type: TransactionType.Expense, categoryId: 'expense-category' }))

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items[1].type).toBe(TransactionType.Expense)
  })

  it('deve trocar o tipo mantendo a categoria "Ambas" (RN-0042)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, categoryId: new UniqueEntityID('both-category') }, new UniqueEntityID('both-1')))

    const result = await sut.execute(request({ transactionId: 'both-1', type: TransactionType.Income }))

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items[1].type).toBe(TransactionType.Income)
  })

  it('deve recusar a troca do tipo da transação que possui estornos, sem alterá-la (RN-0191)', async () => {
    await refundsRepository.create(makeRefund({ ownerId, transactionId: new UniqueEntityID('transaction-1'), amount: Money.fromCents(1000) }))

    const result = await sut.execute(request({ type: TransactionType.Income, categoryId: 'income-category' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(TransactionTypeChangeNotAllowedError)
    }
    expect(storedTransaction().type).toBe(TransactionType.Expense)
  })

  it('deve aceitar o mesmo tipo informado de novo na transação que possui estornos (RN-0191)', async () => {
    await refundsRepository.create(makeRefund({ ownerId, transactionId: new UniqueEntityID('transaction-1'), amount: Money.fromCents(1000) }))

    const result = await sut.execute(request({ type: TransactionType.Expense, description: 'Jantar' }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().description).toBe('Jantar')
  })

  it('deve recusar o valor um centavo abaixo da soma dos estornos, sem alterar a transação (RN-0192)', async () => {
    await refundsRepository.create(makeRefund({ ownerId, transactionId: new UniqueEntityID('transaction-1'), amount: Money.fromCents(2000) }))
    await refundsRepository.create(makeRefund({ ownerId, transactionId: new UniqueEntityID('transaction-1'), amount: Money.fromCents(1000) }))

    const result = await sut.execute(request({ amount: Money.fromCents(2999) }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(RefundsExceedTransactionAmountError)
    }
    expect(storedTransaction().amount.amountInCents).toBe(4590)
  })

  it('deve aceitar o valor igual à soma dos estornos (RN-0192)', async () => {
    await refundsRepository.create(makeRefund({ ownerId, transactionId: new UniqueEntityID('transaction-1'), amount: Money.fromCents(3000) }))

    const result = await sut.execute(request({ amount: Money.fromCents(3000) }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().amount.amountInCents).toBe(3000)
  })

  it('deve recusar a troca de tipo que deixa a categoria atual com natureza incompatível (RN-0042)', async () => {
    const result = await sut.execute(request({ type: TransactionType.Income }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleCategoryNatureError)
    }
    expect(storedTransaction().type).toBe(TransactionType.Expense)
  })

  it('deve recusar a categoria de natureza incompatível com o tipo atual (RN-0042)', async () => {
    const result = await sut.execute(request({ categoryId: 'income-category' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleCategoryNatureError)
    }
    expect(storedTransaction().categoryId?.toString()).toBe('expense-category')
  })

  it('deve recusar a troca para uma conta arquivada, sem alterar a transação (RN-0188)', async () => {
    accountsRepository.items[1].archive(ARCHIVED_AT)

    const result = await sut.execute(request({ accountId: 'account-2' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ArchivedAccountError)
    }

    expect(storedTransaction().accountId.toString()).toBe('account-1')
  })

  it('deve alterar os demais dados da transação da conta arquivada, também quando ela é informada de novo (RN-0188)', async () => {
    accountsRepository.items[0].archive(ARCHIVED_AT)

    const result = await sut.execute(request({ accountId: 'account-1', description: 'Jantar' }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().description).toBe('Jantar')
  })

  it.each([
    ['de origem', { accountId: 'archived-account' }],
    ['de destino', { destinationAccountId: 'archived-account' }],
  ])('deve recusar a troca da conta %s da "Transferência" por uma arquivada (RN-0188)', async (_, override) => {
    await accountsRepository.create(makeAccount({ ownerId, name: 'Antiga', archivedAt: ARCHIVED_AT }, new UniqueEntityID('archived-account')))
    await addTransfer()

    const result = await sut.execute(request({ transactionId: 'transfer-1', ...override }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ArchivedAccountError)
    }
  })

  it('deve inverter as contas da "Transferência" que já usa uma arquivada (RN-0188)', async () => {
    accountsRepository.items[1].archive(ARCHIVED_AT)

    await addTransfer()

    const result = await sut.execute(request({ transactionId: 'transfer-1', accountId: 'account-2', destinationAccountId: 'account-1' }))

    expect(result.isRight()).toBe(true)
  })

  it('deve recusar a troca para uma categoria arquivada, sem alterar a transação (RN-0188)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Antiga', archivedAt: ARCHIVED_AT }, new UniqueEntityID('archived-category')))

    const result = await sut.execute(request({ categoryId: 'archived-category' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ArchivedCategoryError)
    }
    expect(storedTransaction().categoryId?.toString()).toBe('expense-category')
  })

  it('deve recusar a troca para a subcategoria não arquivada de uma categoria arquivada (RN-0189)', async () => {
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Antiga', archivedAt: ARCHIVED_AT }, new UniqueEntityID('archived-category')))
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Feira', parentId: new UniqueEntityID('archived-category') }, new UniqueEntityID('subcategory')))

    const result = await sut.execute(request({ categoryId: 'subcategory' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ArchivedCategoryError)
    }
  })

  it('deve alterar os demais dados da transação que já usa uma categoria arquivada (RN-0188)', async () => {
    categoriesRepository.items[0].archive(ARCHIVED_AT)

    const result = await sut.execute(request({ amount: Money.fromCents(100), type: TransactionType.Expense }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().amount.amountInCents).toBe(100)
  })

  it('deve aceitar a categoria arquivada que a transação já usa quando ela é informada de novo (RN-0188)', async () => {
    categoriesRepository.items[0].archive(ARCHIVED_AT)

    const result = await sut.execute(request({ categoryId: 'expense-category', description: 'Jantar' }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().description).toBe('Jantar')
  })

  it('deve alterar o valor sem revalidar a categoria quando a categorização não muda', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, categoryId: new UniqueEntityID('missing-category') }, new UniqueEntityID('orphan-1')))

    const result = await sut.execute(request({ transactionId: 'orphan-1', amount: Money.fromCents(100) }))

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items[1].amount.amountInCents).toBe(100)
  })

  it('deve recusar a categoria informada para a "Transferência" (RN-0043)', async () => {
    await addTransfer()

    const result = await sut.execute(request({ transactionId: 'transfer-1', categoryId: 'both-category' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleTransactionFieldError)
    }
    expect(transactionsRepository.items[1].categoryId).toBeNull()
  })

  it('deve recusar a conta de destino informada para a "Despesa" (RN-0044)', async () => {
    const result = await sut.execute(request({ destinationAccountId: 'account-2' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleTransactionFieldError)
    }
    expect(storedTransaction().destinationAccountId).toBeNull()
  })

  it('deve aceitar o tipo "Transferência" reenviado na própria "Transferência" (RN-0089)', async () => {
    await addTransfer()

    const result = await sut.execute(request({ transactionId: 'transfer-1', type: TransactionType.Transfer, amount: Money.fromCents(100) }))

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items[1].amount.amountInCents).toBe(100)
  })

  it('deve trocar a conta de destino da "Transferência" por outra conta "Padrão" do usuário (RN-0044, RN-0045)', async () => {
    await accountsRepository.create(makeAccount({ ownerId, name: 'Poupança' }, new UniqueEntityID('account-3')))
    await addTransfer()

    const result = await sut.execute(request({ transactionId: 'transfer-1', destinationAccountId: 'account-3' }))

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items[1].destinationAccountId?.toString()).toBe('account-3')
  })

  it.each([
    ['a conta de destino', { destinationAccountId: 'account-1' }],
    ['a conta de origem', { accountId: 'account-2' }],
  ])('deve recusar a troca que deixa %s igual à outra ponta da "Transferência" (RN-0046)', async (_, override) => {
    await addTransfer()

    const result = await sut.execute(request({ transactionId: 'transfer-1', ...override }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(TransferSameAccountError)
    }
    expect(transactionsRepository.items[1].accountId.toString()).toBe('account-1')
    expect(transactionsRepository.items[1].destinationAccountId?.toString()).toBe('account-2')
  })

  it.each([
    ['de destino', { destinationAccountId: 'credit-card-account' }],
    ['de origem', { accountId: 'credit-card-account' }],
  ])('deve recusar a conta %s de grupo "Cartão de Crédito" na "Transferência" (RN-0045)', async (_, override) => {
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card-account')))
    await addTransfer()

    const result = await sut.execute(request({ transactionId: 'transfer-1', ...override }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    }
  })

  it('deve responder como inexistente a conta de destino de outro usuário (RN-0010, RN-0011)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: otherOwnerId }, new UniqueEntityID('foreign-account')))
    await addTransfer()

    const result = await sut.execute(request({ transactionId: 'transfer-1', destinationAccountId: 'foreign-account' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(transactionsRepository.items[1].destinationAccountId?.toString()).toBe('account-2')
  })

  it('deve recusar o cartão de débito na "Transferência" (RN-0102)', async () => {
    await addTransfer()

    const result = await sut.execute(request({ transactionId: 'transfer-1', debitCardId: 'debit-card-1' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleDebitCardError)
    }
  })

  it('deve recusar a troca do tipo para "Transferência" (RN-0089)', async () => {
    const result = await sut.execute(request({ type: TransactionType.Transfer }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(TransactionTypeChangeNotAllowedError)
    }
    expect(storedTransaction().type).toBe(TransactionType.Expense)
  })

  it('deve recusar a troca do tipo de "Transferência" para "Despesa" (RN-0089)', async () => {
    await addTransfer()

    const result = await sut.execute(request({ transactionId: 'transfer-1', type: TransactionType.Expense, categoryId: 'expense-category' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(TransactionTypeChangeNotAllowedError)
    }
    expect(transactionsRepository.items[1].type).toBe(TransactionType.Transfer)
  })

  it('deve alterar o valor da "Transferência" sem exigir categoria (RN-0043)', async () => {
    await addTransfer()

    const result = await sut.execute(request({ transactionId: 'transfer-1', amount: Money.fromCents(100) }))

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items[1].amount.amountInCents).toBe(100)
  })

  it('deve recusar a data futura na transação "Efetivada" (RN-0131)', async () => {
    const result = await sut.execute(request({ date: LocalDate.parse('2026-12-18') }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(SettledTransactionWithFutureDateError)
    }
    expect(storedTransaction().date.toString()).toBe('2026-12-10')
  })

  it('deve aceitar a data de hoje na transação "Efetivada" (RN-0131)', async () => {
    const result = await sut.execute(request({ date: LocalDate.parse('2026-12-17') }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().status).toBe(TransactionStatus.Settled)
  })

  it('deve considerar a data atual no fuso do usuário, e não em UTC (RN-0129, RN-0131)', async () => {
    clock.setNow(new Date('2026-12-18T01:30:00Z'))

    const result = await sut.execute(request({ date: LocalDate.parse('2026-12-18') }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(SettledTransactionWithFutureDateError)
    }
  })

  it('deve aceitar a data futura na transação "Prevista", mantendo a situação (RN-0131)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, status: TransactionStatus.Planned }, new UniqueEntityID('planned-1')))

    const result = await sut.execute(request({ transactionId: 'planned-1', date: LocalDate.parse('2027-01-05') }))

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items[1].date.toString()).toBe('2027-01-05')
    expect(transactionsRepository.items[1].status).toBe(TransactionStatus.Planned)
  })

  it('deve manter a origem da transação (RN-0156)', async () => {
    await transactionsRepository.create(makeTransaction({ ownerId, origin: TransactionOrigin.Assistant }, new UniqueEntityID('assistant-1')))

    await sut.execute(request({ transactionId: 'assistant-1', amount: Money.fromCents(100) }))

    expect(transactionsRepository.items[1].origin).toBe(TransactionOrigin.Assistant)
  })

  it('deve vincular à despesa da conta "Padrão" o cartão de débito dessa conta (RN-0102)', async () => {
    const result = await sut.execute(request({ debitCardId: 'debit-card-1' }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().debitCardId?.toString()).toBe('debit-card-1')
  })

  it('deve remover o cartão de débito quando ele é informado como nulo (RN-0102)', async () => {
    await sut.execute(request({ debitCardId: 'debit-card-1' }))

    await sut.execute(request({ debitCardId: null }))

    expect(storedTransaction().debitCardId).toBeNull()
  })

  it('deve manter o cartão de débito quando ele não é informado', async () => {
    await sut.execute(request({ debitCardId: 'debit-card-1' }))

    await sut.execute(request({ amount: Money.fromCents(100) }))

    expect(storedTransaction().debitCardId?.toString()).toBe('debit-card-1')
  })

  it('deve trocar a conta junto com o cartão de débito vinculado à nova conta (RN-0102)', async () => {
    await sut.execute(request({ debitCardId: 'debit-card-1' }))

    const result = await sut.execute(request({ accountId: 'account-2', debitCardId: 'debit-card-2' }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().accountId.toString()).toBe('account-2')
    expect(storedTransaction().debitCardId?.toString()).toBe('debit-card-2')
  })

  it('deve recusar o cartão de débito vinculado a outra conta, sem alterar a transação (RN-0102)', async () => {
    const result = await sut.execute(request({ debitCardId: 'debit-card-2' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleDebitCardError)
    }
    expect(storedTransaction().debitCardId).toBeNull()
  })

  it('deve recusar a troca de conta que deixa o cartão de débito vinculado a outra conta (RN-0102)', async () => {
    await sut.execute(request({ debitCardId: 'debit-card-1' }))

    const result = await sut.execute(request({ accountId: 'account-2' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleDebitCardError)
    }
    expect(storedTransaction().accountId.toString()).toBe('account-1')
  })

  it('deve recusar a troca para a conta de cartão de crédito com o cartão de débito (RN-0102)', async () => {
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card-account')))
    await sut.execute(request({ debitCardId: 'debit-card-1' }))

    const result = await sut.execute(request({ accountId: 'credit-card-account' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    }
    expect(storedTransaction().accountId.toString()).toBe('account-1')
  })

  it('deve recusar a troca de "Despesa" para "Receita" que mantém o cartão de débito (RN-0102)', async () => {
    await sut.execute(request({ debitCardId: 'debit-card-1' }))

    const result = await sut.execute(request({ type: TransactionType.Income, categoryId: 'income-category' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleDebitCardError)
    }
    expect(storedTransaction().type).toBe(TransactionType.Expense)
  })

  it('deve trocar "Despesa" por "Receita" removendo o cartão de débito (RN-0102)', async () => {
    await sut.execute(request({ debitCardId: 'debit-card-1' }))

    const result = await sut.execute(request({ type: TransactionType.Income, categoryId: 'income-category', debitCardId: null }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().type).toBe(TransactionType.Income)
    expect(storedTransaction().debitCardId).toBeNull()
  })

  it('deve responder ResourceNotFoundError quando o cartão de débito não existe', async () => {
    const result = await sut.execute(request({ debitCardId: 'missing-debit-card' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder como inexistente o cartão de débito de outro usuário (RN-0010, RN-0011)', async () => {
    await debitCardsRepository.create(makeDebitCard({ ownerId: otherOwnerId, accountId: new UniqueEntityID('account-1') }, new UniqueEntityID('debit-card-b')))

    const result = await sut.execute(request({ debitCardId: 'debit-card-b' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(storedTransaction().debitCardId).toBeNull()
  })

  it('deve recusar a troca para um cartão de débito arquivado, sem alterar a transação (RN-0104, RN-0188)', async () => {
    debitCardsRepository.items[0].archive(ARCHIVED_AT)

    const result = await sut.execute(request({ debitCardId: 'debit-card-1' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ArchivedDebitCardError)
    }
    expect(storedTransaction().debitCardId).toBeNull()
  })

  it('deve permitir alterar os demais dados da transação que já usa o cartão de débito arquivado (RN-0104, RN-0188)', async () => {
    await sut.execute(request({ debitCardId: 'debit-card-1' }))
    debitCardsRepository.items[0].archive(ARCHIVED_AT)

    const result = await sut.execute(request({ amount: Money.fromCents(100), description: 'Jantar' }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().amount.amountInCents).toBe(100)
    expect(storedTransaction().debitCardId?.toString()).toBe('debit-card-1')
  })

  it('deve aceitar informar de novo o cartão de débito arquivado que a transação já usa (RN-0188)', async () => {
    await sut.execute(request({ debitCardId: 'debit-card-1' }))
    debitCardsRepository.items[0].archive(ARCHIVED_AT)

    const result = await sut.execute(request({ debitCardId: 'debit-card-1', description: 'Jantar' }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().debitCardId?.toString()).toBe('debit-card-1')
  })

  it('deve responder ResourceNotFoundError quando a conta da transação não existe ao validar o cartão de débito', async () => {
    accountsRepository.items.splice(0, 1)

    const result = await sut.execute(request({ debitCardId: 'debit-card-1' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError quando a transação não existe', async () => {
    const result = await sut.execute(request({ transactionId: 'missing-transaction' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder como inexistente a transação de outro usuário, sem alterá-la (RN-0010, RN-0011)', async () => {
    const result = await sut.execute(request({ ownerId: otherOwnerId.toString(), amount: Money.fromCents(1) }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(storedTransaction().amount.amountInCents).toBe(4590)
  })

  it('deve responder como inexistente a conta de outro usuário (RN-0010, RN-0011)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: otherOwnerId }, new UniqueEntityID('account-b')))

    const result = await sut.execute(request({ accountId: 'account-b' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(storedTransaction().accountId.toString()).toBe('account-1')
  })

  it('deve responder ResourceNotFoundError quando a conta não existe', async () => {
    const result = await sut.execute(request({ accountId: 'missing-account' }))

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
    expect(storedTransaction().categoryId?.toString()).toBe('expense-category')
  })

  it('deve responder ResourceNotFoundError quando a categoria não existe (RN-0042)', async () => {
    const result = await sut.execute(request({ categoryId: 'missing-category' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe ao validar a data', async () => {
    usersRepository.items.splice(0, 1)

    const result = await sut.execute(request({ date: LocalDate.parse('2026-12-11') }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve atribuir a transação à Fatura da nova data quando a Conta é de cartão (RN-0053, RN-0093)', async () => {
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card')))

    const result = await sut.execute(request({ accountId: 'credit-card', date: LocalDate.parse('2026-12-04') }))

    expect(result.isRight()).toBe(true)
    expect(invoicesRepository.items).toHaveLength(1)
    expect(invoicesRepository.items[0].accountId.toString()).toBe('credit-card')
    expect(invoicesRepository.items[0].period.start.toString()).toBe('2026-12-04')
    expect(invoicesRepository.items[0].period.contains(storedTransaction().date)).toBe(true)
  })

  it('deve abrir na nova Conta de cartão também a Fatura da data de cada estorno (RN-0058, RN-0095)', async () => {
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card')))
    await refundsRepository.create(makeRefund({ ownerId, transactionId: new UniqueEntityID('transaction-1'), date: LocalDate.parse('2027-01-04') }))

    const result = await sut.execute(request({ accountId: 'credit-card' }))

    expect(result.isRight()).toBe(true)
    expect(invoicesRepository.items.map(invoice => invoice.period.closingDate.toString())).toEqual(['2027-01-03', '2027-02-03'])
  })

  it('não deve abrir Fatura quando a edição não muda a conta nem a data (RN-0053)', async () => {
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card')))
    await transactionsRepository.create(
      makeTransaction(
        { ownerId, accountId: new UniqueEntityID('credit-card'), categoryId: new UniqueEntityID('expense-category'), type: TransactionType.Expense },
        new UniqueEntityID('card-transaction'),
      ),
    )

    const result = await sut.execute(request({ transactionId: 'card-transaction', amount: Money.fromCents(9900) }))

    expect(result.isRight()).toBe(true)
    expect(invoicesRepository.items).toHaveLength(0)
  })

  it('não deve abrir Fatura quando a nova data é de transação em Conta de grupo "Padrão" (RN-0052)', async () => {
    const result = await sut.execute(request({ date: LocalDate.parse('2026-12-11') }))

    expect(result.isRight()).toBe(true)
    expect(invoicesRepository.items).toHaveLength(0)
  })

  it('deve substituir as tags da transação pelas informadas (RN-0037)', async () => {
    storedTransaction().replaceTags([new UniqueEntityID('tag-1')])

    const result = await sut.execute(request({ tagIds: ['tag-2'] }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().tagIds.map(tagId => tagId.toString())).toEqual(['tag-2'])
  })

  it('deve remover todas as tags da transação quando a lista vem vazia (RN-0037)', async () => {
    storedTransaction().replaceTags([new UniqueEntityID('tag-1'), new UniqueEntityID('tag-2')])

    await sut.execute(request({ tagIds: [] }))

    expect(storedTransaction().tagIds).toEqual([])
  })

  it('deve manter as tags da transação quando a edição não traz tagIds (RN-0037)', async () => {
    storedTransaction().replaceTags([new UniqueEntityID('tag-1')])

    await sut.execute(request({ description: 'Jantar' }))

    expect(storedTransaction().tagIds.map(tagId => tagId.toString())).toEqual(['tag-1'])
  })

  it('deve alterar as tags da transferência (RN-0037)', async () => {
    await addTransfer()

    const result = await sut.execute(request({ transactionId: 'transfer-1', tagIds: ['tag-1', 'tag-2'] }))

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.transaction.tagIds.map(tagId => tagId.toString())).toEqual(['tag-1', 'tag-2'])
    }
  })

  it('deve alterar as tags da despesa que possui estornos (RN-0037)', async () => {
    await refundsRepository.create(makeRefund({ ownerId, transactionId: new UniqueEntityID('transaction-1'), amount: Money.fromCents(1000) }))

    const result = await sut.execute(request({ tagIds: ['tag-1'] }))

    expect(result.isRight()).toBe(true)
    expect(storedTransaction().tagIds.map(tagId => tagId.toString())).toEqual(['tag-1'])
  })

  it('deve responder como inexistente a tag de outro usuário e manter as tags da transação (RN-0010, RN-0011)', async () => {
    storedTransaction().replaceTags([new UniqueEntityID('tag-1')])

    const result = await sut.execute(request({ tagIds: ['tag-2', 'other-tag'] }))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(storedTransaction().tagIds.map(tagId => tagId.toString())).toEqual(['tag-1'])
  })

  it('deve gravar como exceção a transação de uma repetição editada sem escopo (RN-0066, RN-0067)', async () => {
    const recurring = makeTransaction({ ownerId, recurrenceId: new UniqueEntityID('recurrence-1') }, new UniqueEntityID('marked'))

    await transactionsRepository.create(recurring)

    const result = await sut.execute(request({ transactionId: 'marked', amount: Money.fromCents(100) }))

    expect(result.isRight()).toBe(true)
    expect(recurring.isException).toBe(true)
  })

  it('não deve marcar como exceção a transação que não se repete (RN-0067)', async () => {
    await sut.execute(request({ amount: Money.fromCents(100) }))

    expect(storedTransaction().isException).toBe(false)
  })

  it('deve recusar o escopo da série na transação que não se repete (RN-0066)', async () => {
    const result = await sut.execute(request({ amount: Money.fromCents(100), scope: RecurrenceEditScope.All }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleTransactionFieldError)
    }
    expect(storedTransaction().amount.amountInCents).toBe(4590)
  })

  it('deve alterar a série da transação marcada quando o escopo é "Todas" (RN-0066)', async () => {
    const recurrence = makeStandardRecurrence({ ownerId, amount: Money.fromCents(4590) }, new UniqueEntityID('recurrence-1'))
    const marked = makeTransaction({ ownerId, recurrenceId: recurrence.id }, new UniqueEntityID('marked'))

    await recurrencesRepository.create(recurrence)
    await transactionsRepository.create(marked)

    const result = await sut.execute(request({ transactionId: 'marked', amount: Money.fromCents(100), scope: RecurrenceEditScope.All }))

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.transaction).toBe(marked)
    }
    expect(marked.isException).toBe(false)
    expect(recurrence.series?.template.amount.amountInCents).toBe(100)
  })

  it('deve alterar a transação lida com a trava, e não a leitura anterior (RN-0066)', async () => {
    const stale = makeTransaction({ ownerId, recurrenceId: new UniqueEntityID('recurrence-1') }, new UniqueEntityID('marked'))
    const current = makeTransaction({ ownerId, recurrenceId: new UniqueEntityID('recurrence-2') }, new UniqueEntityID('marked'))

    await transactionsRepository.create(current)
    vi.spyOn(transactionsRepository, 'findById').mockResolvedValueOnce(stale)

    const result = await sut.execute(request({ transactionId: 'marked', amount: Money.fromCents(100) }))

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.transaction.recurrenceId?.toString()).toBe('recurrence-2')
    }
  })

  it('deve devolver ResourceNotFoundError quando a transação foi excluída antes da trava', async () => {
    vi.spyOn(transactionsRepository, 'findByIdForUpdate').mockResolvedValueOnce(null)

    const result = await sut.execute(request({ amount: Money.fromCents(100) }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })
})
