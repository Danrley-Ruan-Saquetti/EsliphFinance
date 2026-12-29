import { beforeEach, describe, expect, it } from 'vitest'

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
import { CreateTransactionRequest, CreateTransactionUseCase } from '@domain/transaction/application/use-cases/create-transaction'
import { IncompatibleDebitCardError } from '@domain/transaction/application/use-cases/errors/incompatible-debit-card-error'
import { RecurrenceStartOutsideFrequencyError } from '@domain/transaction/application/use-cases/errors/recurrence-start-outside-frequency-error'
import { RecurrenceFrequency } from '@domain/transaction/enterprise/entities/recurrence-frequency'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { TransactionOrigin } from '@domain/transaction/enterprise/entities/transaction-origin'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryCategoriesRepository } from '@infra/database/in-memory/in-memory-categories-repository'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryTagsRepository } from '@infra/database/in-memory/in-memory-tags-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUnitOfWork } from '@infra/database/in-memory/in-memory-unit-of-work'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeCategory } from '@tests/factories/make-category'
import { makeDebitCard } from '@tests/factories/make-debit-card'
import { makeTag } from '@tests/factories/make-tag'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'
import { RecordingUnitOfWork } from '@tests/fakes/recording-unit-of-work'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const otherOwnerId = new UniqueEntityID('owner-b')
const SAO_PAULO_NOON = new Date('2026-12-17T15:00:00Z')
const ARCHIVED_AT = new Date('2026-12-01T12:00:00Z')

let transactionsRepository: InMemoryTransactionsRepository
let accountsRepository: InMemoryAccountsRepository
let categoriesRepository: InMemoryCategoriesRepository
let debitCardsRepository: InMemoryDebitCardsRepository
let usersRepository: InMemoryUsersRepository
let invoicesRepository: InMemoryInvoicesRepository
let tagsRepository: InMemoryTagsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let clock: FakeClock
let sut: CreateTransactionUseCase

describe('Criar transação', () => {
  beforeEach(async () => {
    transactionsRepository = new InMemoryTransactionsRepository()
    accountsRepository = new InMemoryAccountsRepository()
    categoriesRepository = new InMemoryCategoriesRepository()
    debitCardsRepository = new InMemoryDebitCardsRepository()
    usersRepository = new InMemoryUsersRepository()
    invoicesRepository = new InMemoryInvoicesRepository()
    tagsRepository = new InMemoryTagsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    clock = new FakeClock(SAO_PAULO_NOON)
    sut = new CreateTransactionUseCase(transactionsRepository, accountsRepository, categoriesRepository, debitCardsRepository, usersRepository, clock, invoicesRepository, new InMemoryUnitOfWork(), tagsRepository, recurrencesRepository)

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('account-1')))
    await categoriesRepository.create(makeCategory({ ownerId, nature: CategoryNature.Expense }, new UniqueEntityID('expense-category')))
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Salário', nature: CategoryNature.Income }, new UniqueEntityID('income-category')))
    await categoriesRepository.create(makeCategory({ ownerId, name: 'Diversos', nature: CategoryNature.Both }, new UniqueEntityID('both-category')))
    await debitCardsRepository.create(makeDebitCard({ ownerId, accountId: new UniqueEntityID('account-1') }, new UniqueEntityID('debit-card-1')))
    await tagsRepository.create(makeTag({ ownerId, name: 'Viagem' }, new UniqueEntityID('tag-1')))
    await tagsRepository.create(makeTag({ ownerId, name: 'Trabalho' }, new UniqueEntityID('tag-2')))
    await tagsRepository.create(makeTag({ ownerId: otherOwnerId, name: 'Alheia' }, new UniqueEntityID('other-tag')))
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

  it('deve recusar a conta arquivada, sem criar a transação (RN-0188)', async () => {
    accountsRepository.items[0].archive(ARCHIVED_AT)

    const result = await sut.execute(request())

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ArchivedAccountError)
    }

    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve criar a transação na conta desarquivada (RN-0106)', async () => {
    accountsRepository.items[0].archive(ARCHIVED_AT)
    accountsRepository.items[0].unarchive()

    const result = await sut.execute(request())

    expect(result.isRight()).toBe(true)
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

  it('deve criar a despesa sem cartão de débito', async () => {
    await sut.execute(request())

    expect(transactionsRepository.items[0].debitCardId).toBeNull()
  })

  it('deve criar a despesa da conta "Padrão" com o cartão de débito vinculado a essa conta (RN-0102)', async () => {
    const result = await sut.execute(request({ debitCardId: 'debit-card-1' }))

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items[0].debitCardId?.toString()).toBe('debit-card-1')
  })

  it('deve recusar o cartão de débito na receita, sem criar a transação (RN-0102)', async () => {
    const result = await sut.execute(request({ type: TransactionType.Income, categoryId: 'income-category', debitCardId: 'debit-card-1' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleDebitCardError)
    }
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve recusar o cartão de débito vinculado a outra conta, sem criar a transação (RN-0102)', async () => {
    await accountsRepository.create(makeAccount({ ownerId, name: 'Inter' }, new UniqueEntityID('account-2')))
    await debitCardsRepository.create(makeDebitCard({ ownerId, accountId: new UniqueEntityID('account-2'), name: 'Débito Inter' }, new UniqueEntityID('debit-card-2')))

    const result = await sut.execute(request({ debitCardId: 'debit-card-2' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleDebitCardError)
    }
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve recusar o cartão de débito na despesa da conta de cartão de crédito, sem criar a transação (RN-0102)', async () => {
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card-account')))

    const result = await sut.execute(request({ accountId: 'credit-card-account', debitCardId: 'debit-card-1' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    }
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve recusar o cartão de débito arquivado, sem criar a transação (RN-0104, RN-0188)', async () => {
    const archivedDebitCard = makeDebitCard({ ownerId, accountId: new UniqueEntityID('account-1'), name: 'Débito Antigo', archivedAt: ARCHIVED_AT })

    await debitCardsRepository.create(archivedDebitCard)

    const result = await sut.execute(request({ debitCardId: archivedDebitCard.id.toString() }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ArchivedDebitCardError)
    }
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve aceitar o cartão de débito desarquivado (RN-0105)', async () => {
    const debitCard = makeDebitCard({ ownerId, accountId: new UniqueEntityID('account-1'), name: 'Débito Antigo', archivedAt: ARCHIVED_AT })

    debitCard.unarchive()
    await debitCardsRepository.create(debitCard)

    const result = await sut.execute(request({ debitCardId: debitCard.id.toString() }))

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items[0].debitCardId).toEqual(debitCard.id)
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
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await sut.execute(request({ ownerId: 'missing-user' }))

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve atribuir a "Despesa" lançada em Conta de cartão à Fatura cujo período contém a data (RN-0052, RN-0053)', async () => {
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card')))

    const result = await sut.execute(request({ accountId: 'credit-card', date: LocalDate.parse('2026-12-03') }))

    expect(result.isRight()).toBe(true)
    expect(transactionsRepository.items).toHaveLength(1)
    expect(invoicesRepository.items).toHaveLength(1)
    expect(invoicesRepository.items[0].accountId.toString()).toBe('credit-card')
    expect(invoicesRepository.items[0].period.contains(transactionsRepository.items[0].date)).toBe(true)
    expect(invoicesRepository.items[0].period.closingDate.toString()).toBe('2026-12-03')
  })

  it('não deve abrir Fatura para a transação em Conta de grupo "Padrão" (RN-0052)', async () => {
    const result = await sut.execute(request())

    expect(result.isRight()).toBe(true)
    expect(invoicesRepository.items).toHaveLength(0)
  })

  it('não deve abrir Fatura quando a transação é recusada', async () => {
    await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card')))

    const result = await sut.execute(request({ accountId: 'credit-card', categoryId: 'income-category' }))

    expect(result.isLeft()).toBe(true)
    expect(invoicesRepository.items).toHaveLength(0)
  })

  it('deve criar a transação sem tags quando nenhuma é informada (RN-0037)', async () => {
    await sut.execute(request())

    expect(transactionsRepository.items[0].tagIds).toEqual([])
  })

  it('deve gravar a transação com uma tag (RN-0037)', async () => {
    await sut.execute(request({ tagIds: ['tag-1'] }))

    expect(transactionsRepository.items[0].tagIds.map(tagId => tagId.toString())).toEqual(['tag-1'])
  })

  it('deve gravar a transação com várias tags, sem repetir a mesma tag (RN-0037)', async () => {
    await sut.execute(request({ tagIds: ['tag-1', 'tag-2', 'tag-1'] }))

    expect(transactionsRepository.items[0].tagIds.map(tagId => tagId.toString())).toEqual(['tag-1', 'tag-2'])
  })

  it('deve aceitar a mesma tag em transações de categorias diferentes (RN-0038)', async () => {
    await sut.execute(request({ categoryId: 'expense-category', tagIds: ['tag-1'] }))
    await sut.execute(request({ categoryId: 'income-category', type: TransactionType.Income, tagIds: ['tag-1'] }))

    expect(transactionsRepository.items.map(transaction => transaction.tagIds.map(tagId => tagId.toString()))).toEqual([['tag-1'], ['tag-1']])
  })

  it('deve responder ResourceNotFoundError quando a tag não existe', async () => {
    const result = await sut.execute(request({ tagIds: ['tag-1', 'tag-inexistente'] }))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(transactionsRepository.items).toHaveLength(0)
  })

  it('deve responder como inexistente a tag de outro usuário e não gravar a transação (RN-0010, RN-0011)', async () => {
    const result = await sut.execute(request({ tagIds: ['other-tag'] }))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(transactionsRepository.items).toHaveLength(0)
  })

  describe('com repetição "Padrão"', () => {
    const monthly = { type: RecurrenceType.Standard, frequency: RecurrenceFrequency.Monthly } as const

    it('deve gravar só a transação marcada, vinculada à série do usuário (RN-0059, RN-0060, RN-0063, RN-0010)', async () => {
      const result = await sut.execute(request({ recurrence: monthly }))

      expect(result.isRight()).toBe(true)
      if (result.isRight()) {
        expect(result.value.transaction).toBe(transactionsRepository.items[0])
        expect(result.value.installments).toEqual([])
      }

      expect(recurrencesRepository.items).toHaveLength(1)
      expect(recurrencesRepository.items[0].isOwnedBy(OWNER_ID)).toBe(true)
      expect(recurrencesRepository.items[0].type).toBe(RecurrenceType.Standard)

      expect(transactionsRepository.items).toHaveLength(1)
      expect(transactionsRepository.items[0].recurrenceId).toEqual(recurrencesRepository.items[0].id)
      expect(transactionsRepository.items[0].installment).toBeNull()
      expect(transactionsRepository.items[0].status).toBe(TransactionStatus.Settled)
    })

    it('deve guardar na série a frequência, a data inicial e os dados da transação marcada, sem data final (RN-0061, RN-0062)', async () => {
      await sut.execute(request({ debitCardId: 'debit-card-1', tagIds: ['tag-1'], recurrence: monthly }))

      const [occurrence] = recurrencesRepository.items[0].listOccurrences({ to: LocalDate.parse('2027-01-31') })

      expect(recurrencesRepository.items[0].series).toMatchObject({ frequency: RecurrenceFrequency.Monthly, startDate: LocalDate.parse('2026-12-10'), endDate: null })
      expect(occurrence.date.toString()).toBe('2027-01-10')
      expect(occurrence.accountId.toString()).toBe('account-1')
      expect(occurrence.categoryId?.toString()).toBe('expense-category')
      expect(occurrence.debitCardId?.toString()).toBe('debit-card-1')
      expect(occurrence.amount.amountInCents).toBe(4590)
      expect(occurrence.description).toBe('Almoço')
      expect(occurrence.tagIds.map(tagId => tagId.toString())).toEqual(['tag-1'])
    })

    it('deve guardar a data final informada (RN-0062)', async () => {
      const endDate = LocalDate.parse('2027-06-10')

      await sut.execute(request({ recurrence: { ...monthly, endDate } }))

      expect(recurrencesRepository.items[0].series?.endDate).toEqual(endDate)
    })

    it('deve recusar a data final anterior à data da transação sem gravar nada (RN-0062)', async () => {
      const recurrence = { ...monthly, endDate: LocalDate.parse('2026-12-09') }

      await expect(sut.execute(request({ recurrence }))).rejects.toThrow(InvariantError)

      expect(recurrencesRepository.items).toHaveLength(0)
      expect(transactionsRepository.items).toHaveLength(0)
    })

    it.each([
      [RecurrenceFrequency.Weekdays, '2026-12-12'],
      [RecurrenceFrequency.Weekends, '2026-12-16'],
      [RecurrenceFrequency.EndOfMonth, '2026-12-10'],
    ])('deve recusar, de forma provisória, a frequência %s na data %s, que não pertence a ela (DA-0014)', async (frequency, date) => {
      const result = await sut.execute(request({ date: LocalDate.parse(date), recurrence: { type: RecurrenceType.Standard, frequency } }))

      expect(result.isLeft()).toBe(true)
      expect(result.value).toBeInstanceOf(RecurrenceStartOutsideFrequencyError)
      expect(recurrencesRepository.items).toHaveLength(0)
      expect(transactionsRepository.items).toHaveLength(0)
    })

    it('deve abrir só a Fatura da transação marcada na Conta de cartão (RN-0053, RN-0063)', async () => {
      await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card')))

      await sut.execute(request({ accountId: 'credit-card', recurrence: monthly }))

      expect(invoicesRepository.items).toHaveLength(1)
    })

    it('deve responder como inexistente a conta de outro usuário e não gravar a série (RN-0010, RN-0011)', async () => {
      await accountsRepository.create(makeAccount({ ownerId: otherOwnerId }, new UniqueEntityID('other-account')))

      const result = await sut.execute(request({ accountId: 'other-account', recurrence: monthly }))

      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      expect(recurrencesRepository.items).toHaveLength(0)
    })
  })

  describe('parcelada', () => {
    const inThreeInstallments = { type: RecurrenceType.Installments, installmentCount: 3 } as const

    function storedDates(): string[] {
      return transactionsRepository.items.map(transaction => transaction.date.toString())
    }

    it('deve gerar as parcelas vinculadas à mesma repetição do usuário, identificadas pelo número e pelo total (RN-0059, RN-0064, RN-0010)', async () => {
      const result = await sut.execute(request({ amount: Money.fromCents(10000), recurrence: inThreeInstallments }))

      expect(result.isRight()).toBe(true)
      if (result.isRight()) {
        expect(result.value.transaction).toBe(transactionsRepository.items[0])
        expect(result.value.installments).toEqual(transactionsRepository.items)
      }

      expect(recurrencesRepository.items).toHaveLength(1)
      expect(recurrencesRepository.items[0].ownerId.toString()).toBe(OWNER_ID)
      expect(recurrencesRepository.items[0].type).toBe(RecurrenceType.Installments)

      const recurrenceId = recurrencesRepository.items[0].id.toString()

      expect(transactionsRepository.items.map(({ installment }) => [installment?.recurrenceId, installment?.number, installment?.total])).toEqual([
        [recurrenceId, 1, 3],
        [recurrenceId, 2, 3],
        [recurrenceId, 3, 3],
      ])
    })

    it('deve dividir o valor com a diferença de arredondamento na primeira parcela (RN-0065, RNF-0004)', async () => {
      await sut.execute(request({ amount: Money.fromCents(10000), recurrence: inThreeInstallments }))

      expect(transactionsRepository.items.map(transaction => transaction.amount.amountInCents)).toEqual([3334, 3333, 3333])
    })

    it('deve repetir em cada parcela a conta, a categoria, o cartão de débito, a descrição e as tags (RN-0037, RN-0040, RN-0102)', async () => {
      await sut.execute(request({ debitCardId: 'debit-card-1', tagIds: ['tag-1'], recurrence: inThreeInstallments }))

      expect(transactionsRepository.items).toHaveLength(3)
      for (const transaction of transactionsRepository.items) {
        expect(transaction.accountId.toString()).toBe('account-1')
        expect(transaction.categoryId?.toString()).toBe('expense-category')
        expect(transaction.debitCardId?.toString()).toBe('debit-card-1')
        expect(transaction.description).toBe('Almoço')
        expect(transaction.tagIds.map(tagId => tagId.toString())).toEqual(['tag-1'])
      }
    })

    it('deve definir a data de cada parcela no mesmo dia do mês subsequente, ajustado ao último dia (RN-0197)', async () => {
      await sut.execute(request({ date: LocalDate.parse('2026-12-31'), recurrence: inThreeInstallments }))

      expect(storedDates()).toEqual(['2026-12-31', '2027-01-31', '2027-02-28'])
    })

    it('deve definir a situação de cada parcela pela própria data, com a de hoje "Efetivada" (RN-0049, RN-0131)', async () => {
      await sut.execute(request({ date: LocalDate.parse('2026-11-17'), recurrence: inThreeInstallments }))

      expect(transactionsRepository.items.map(transaction => transaction.status)).toEqual([TransactionStatus.Settled, TransactionStatus.Settled, TransactionStatus.Planned])
    })

    it('deve criar todas as parcelas "Previstas" quando o usuário configurou assim (RN-0130)', async () => {
      const plannerId = new UniqueEntityID('planner')

      await usersRepository.create(makeUser({ createPastTransactionsAsPlanned: true }, plannerId))
      await accountsRepository.create(makeAccount({ ownerId: plannerId }, new UniqueEntityID('planner-account')))
      await categoriesRepository.create(makeCategory({ ownerId: plannerId, nature: CategoryNature.Expense }, new UniqueEntityID('planner-category')))

      await sut.execute(request({ ownerId: 'planner', accountId: 'planner-account', categoryId: 'planner-category', recurrence: inThreeInstallments }))

      expect(transactionsRepository.items.map(transaction => transaction.status)).toEqual([TransactionStatus.Planned, TransactionStatus.Planned, TransactionStatus.Planned])
    })

    it('deve atribuir cada parcela à Fatura do seu período na Conta de cartão (RN-0053)', async () => {
      await accountsRepository.create(makeCreditCardAccount({ ownerId }, new UniqueEntityID('credit-card')))

      await sut.execute(request({ accountId: 'credit-card', recurrence: inThreeInstallments }))

      expect(invoicesRepository.items).toHaveLength(3)
      for (const [index, invoice] of invoicesRepository.items.entries()) {
        expect(invoice.period.contains(transactionsRepository.items[index].date)).toBe(true)
      }
    })

    it('deve recusar uma parcela só sem gravar nada (RN-0064)', async () => {
      const recurrence = { type: RecurrenceType.Installments, installmentCount: 1 } as const

      await expect(sut.execute(request({ recurrence }))).rejects.toThrow(InvariantError)

      expect(recurrencesRepository.items).toHaveLength(0)
      expect(transactionsRepository.items).toHaveLength(0)
    })

    it('deve recusar o valor que deixaria uma parcela zerada sem gravar nada (RN-0041)', async () => {
      await expect(sut.execute(request({ amount: Money.fromCents(2), recurrence: inThreeInstallments }))).rejects.toThrow(InvariantError)

      expect(recurrencesRepository.items).toHaveLength(0)
      expect(transactionsRepository.items).toHaveLength(0)
    })

    it('deve gravar a repetição e todas as parcelas numa única UnitOfWork (RNF-0008)', async () => {
      const unitOfWork = new RecordingUnitOfWork()

      sut = new CreateTransactionUseCase(transactionsRepository, accountsRepository, categoriesRepository, debitCardsRepository, usersRepository, clock, invoicesRepository, unitOfWork, tagsRepository, recurrencesRepository)

      await sut.execute(request({ recurrence: inThreeInstallments }))

      expect(unitOfWork.runs).toBe(1)
      expect(transactionsRepository.items).toHaveLength(3)
    })

    it('deve responder como inexistente a conta de outro usuário e não gravar nenhuma parcela (RN-0010, RN-0011)', async () => {
      await accountsRepository.create(makeAccount({ ownerId: otherOwnerId }, new UniqueEntityID('other-account')))

      const result = await sut.execute(request({ accountId: 'other-account', recurrence: inThreeInstallments }))

      expect(result.isLeft()).toBe(true)
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      expect(recurrencesRepository.items).toHaveLength(0)
      expect(transactionsRepository.items).toHaveLength(0)
    })

    it('não deve criar repetição nem parcelas na transação que não se repete (RN-0059)', async () => {
      const result = await sut.execute(request())

      expect(result.isRight()).toBe(true)
      if (result.isRight()) {
        expect(result.value.installments).toEqual([])
      }

      expect(recurrencesRepository.items).toHaveLength(0)
      expect(transactionsRepository.items[0].installment).toBeNull()
    })
  })
})
