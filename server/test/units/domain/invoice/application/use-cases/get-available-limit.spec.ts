import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { CreditCardTerms } from '@domain/account/enterprise/value-objects/credit-card-terms'
import { findOrOpenInvoice } from '@domain/invoice/application/use-cases/find-or-open-invoice'
import { GetAvailableLimitUseCase } from '@domain/invoice/application/use-cases/get-available-limit'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { Transaction, TransactionProps } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoiceTotalsRepository } from '@infra/database/in-memory/in-memory-invoice-totals-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryRefundsRepository } from '@infra/database/in-memory/in-memory-refunds-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeInvoicePayment } from '@tests/factories/make-invoice-payment'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeRefund } from '@tests/factories/make-refund'
import { makeTransaction } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'

const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('credit-card')
const LIMIT_IN_CENTS = 500000

const OVERDUE_DATE = '2026-11-10'
const CLOSED_DATE = '2026-12-10'
const OPEN_DATE = '2027-01-05'
const FUTURE_DATE = '2027-02-10'

let invoicesRepository: InMemoryInvoicesRepository
let transactionsRepository: InMemoryTransactionsRepository
let refundsRepository: InMemoryRefundsRepository
let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let accountsRepository: InMemoryAccountsRepository
let recurrencesRepository: InMemoryRecurrencesRepository
let usersRepository: InMemoryUsersRepository
let clock: FakeClock
let sut: GetAvailableLimitUseCase

describe('Consultar limite disponível', () => {
  beforeEach(async () => {
    invoicesRepository = new InMemoryInvoicesRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    refundsRepository = new InMemoryRefundsRepository(transactionsRepository)
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(invoicesRepository)
    accountsRepository = new InMemoryAccountsRepository()
    recurrencesRepository = new InMemoryRecurrencesRepository()
    usersRepository = new InMemoryUsersRepository()
    clock = new FakeClock(new Date('2027-01-06T15:00:00Z'))

    sut = new GetAvailableLimitUseCase(
      invoicesRepository,
      new InMemoryInvoiceTotalsRepository(invoicesRepository, transactionsRepository, refundsRepository),
      accountsRepository,
      usersRepository,
      clock,
      invoicePaymentsRepository,
      recurrencesRepository,
    )

    const creditCardTerms = CreditCardTerms.create({ limit: Money.fromCents(LIMIT_IN_CENTS), closingDay: 3, dueDay: 10 })

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
    await accountsRepository.create(makeCreditCardAccount({ ownerId, creditCardTerms }, accountId))
  })

  async function addEntry(date: string, amountInCents: number, override: Partial<TransactionProps> = {}): Promise<Transaction> {
    const entry = makeTransaction({ ownerId, accountId, amount: Money.fromCents(amountInCents), date: LocalDate.parse(date), ...override })

    await findOrOpenInvoice(invoicesRepository, accountsRepository.items[0], entry.date)
    await transactionsRepository.create(entry)

    return entry
  }

  async function addInstallments(firstDate: string, amountInCents: number, installmentCount: number, type: TransactionProps['type'] = TransactionType.Expense): Promise<void> {
    const recurrence = Recurrence.create({ ownerId, type: RecurrenceType.Installments, installmentCount })

    for (const { date, amount, installment } of recurrence.planInstallments(Money.fromCents(amountInCents), LocalDate.parse(firstDate))) {
      await addEntry(date.toString(), amount.amountInCents, { installment, type })
    }
  }

  async function payInvoiceOf(date: string, amountInCents: number): Promise<void> {
    const invoice = await invoicesRepository.findByAccountIdAndDate('credit-card', LocalDate.parse(date))

    await invoicePaymentsRepository.create(
      makeInvoicePayment({ ownerId, creditCardAccountId: accountId, invoiceReferenceDate: invoice?.period.middleDate, amount: Money.fromCents(amountInCents) }),
    )
  }

  async function usedLimit(): Promise<number> {
    const result = await sut.execute({ accountId: 'credit-card', ownerId: 'owner-a' })

    if (result.isLeft()) {
      throw result.value
    }

    return LIMIT_IN_CENTS - result.value.availableLimit.amountInCents
  }

  it('deve ser igual ao limite quando a Conta não tem Faturas (RN-0023)', async () => {
    const result = await sut.execute({ accountId: 'credit-card', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.availableLimit.amountInCents).toBe(LIMIT_IN_CENTS)
    }
  })

  it('deve subtrair o saldo devedor da "Aberta", o das fechadas não vencidas e as parcelas de Faturas futuras (RN-0023)', async () => {
    await addEntry(CLOSED_DATE, 1000)
    await addEntry(OPEN_DATE, 200)
    await addInstallments(FUTURE_DATE, 60, 2)

    expect(await usedLimit()).toBe(1260)
  })

  it('deve reduzir o limite em R$ 1.000,00 logo na criação da compra em 10 vezes (RN-0023, RN-0064, RN-0065)', async () => {
    await addInstallments(OPEN_DATE, 100000, 10)

    expect(await usedLimit()).toBe(100000)
  })

  it('deve reduzir o limite no valor da compra parcelada quando as primeiras parcelas já estão em Faturas vencidas (RN-0023, RN-0094)', async () => {
    await addInstallments('2026-10-05', 100000, 10)

    expect(await usedLimit()).toBe(100000)
  })

  it.each([
    ['vencida', OVERDUE_DATE],
    ['fechada não vencida', CLOSED_DATE],
    ['"Aberta"', OPEN_DATE],
    ['futura', FUTURE_DATE],
  ])('deve devolver ao limite o pagamento da Fatura %s (RN-0023, RN-0057, RN-0091)', async (_invoice, paidInvoiceDate) => {
    await addInstallments(OVERDUE_DATE, 40000, 4)

    await payInvoiceOf(paidInvoiceDate, 2500)

    expect(await usedLimit()).toBe(37500)
  })

  it('deve contar uma vez só a dívida que atravessa Faturas vencidas (RN-0023, RN-0094)', async () => {
    await addEntry('2026-10-10', 1000)
    await addEntry(OVERDUE_DATE, 200)
    await addEntry(CLOSED_DATE, 30)

    expect(await usedLimit()).toBe(1230)
  })

  it('deve aumentar o limite disponível com o crédito levado da Fatura vencida (RN-0023, RN-0091, RN-0094)', async () => {
    await addEntry(OVERDUE_DATE, 1000)
    await addEntry(OPEN_DATE, 300)
    await payInvoiceOf(OVERDUE_DATE, 1500)

    expect(await usedLimit()).toBe(-200)
  })

  it('deve subtrair a dívida da Fatura vencida quando a seguinte é futura (RN-0023, RN-0094)', async () => {
    await addEntry(OVERDUE_DATE, 1000)
    await addInstallments(FUTURE_DATE, 1000, 2)

    expect(await usedLimit()).toBe(2000)
  })

  it('deve manter só as parcelas restantes no limite quando o pagamento da Fatura futura quita a dívida da vencida (RN-0023, RN-0057, RN-0094)', async () => {
    await addEntry(OVERDUE_DATE, 1000)
    await addInstallments(FUTURE_DATE, 1000, 2)

    await payInvoiceOf(FUTURE_DATE, 1500)

    expect(await usedLimit()).toBe(500)
  })

  it('deve abater das parcelas o crédito levado da Fatura vencida para a futura (RN-0023, RN-0091, RN-0094)', async () => {
    await addEntry(OVERDUE_DATE, 1000)
    await addInstallments(FUTURE_DATE, 1000, 2)

    await payInvoiceOf(OVERDUE_DATE, 1500)

    expect(await usedLimit()).toBe(500)
  })

  it('deve abater a "Receita" e o Estorno da Fatura "Aberta" (RN-0023, RN-0058, RN-0196)', async () => {
    const purchase = await addEntry(OPEN_DATE, 1000)

    await addEntry(OPEN_DATE, 200, { type: TransactionType.Income })
    await refundsRepository.create(makeRefund({ ownerId, transactionId: purchase.id, amount: Money.fromCents(300), date: LocalDate.parse(OPEN_DATE) }))

    expect(await usedLimit()).toBe(500)
  })

  it('deve abater a parcela de "Receita" atribuída a Fatura futura (RN-0023, RN-0196)', async () => {
    await addInstallments(FUTURE_DATE, 1000, 2)
    await addInstallments(FUTURE_DATE, 400, 2, TransactionType.Income)

    expect(await usedLimit()).toBe(600)
  })

  it('deve subtrair só as parcelas da Fatura futura que tem outros lançamentos (RN-0023)', async () => {
    await addInstallments(FUTURE_DATE, 1000, 2)
    await addEntry(FUTURE_DATE, 700)

    expect(await usedLimit()).toBe(1000)
  })

  it('deve subtrair a ocorrência não gravada da Fatura "Aberta" e não a da futura (RN-0023, RN-0204)', async () => {
    await addEntry(OPEN_DATE, 100)
    await addInstallments(FUTURE_DATE, 1000, 2)
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, amount: Money.fromCents(50), startDate: LocalDate.parse('2026-12-20') }))

    expect(await usedLimit()).toBe(1150)
  })

  it('deve ficar negativo quando as compras superam o limite (RN-0023)', async () => {
    await addEntry(OPEN_DATE, LIMIT_IN_CENTS + 1)

    expect(await usedLimit()).toBe(LIMIT_IN_CENTS + 1)
  })

  it('deve considerar a Fatura futura "Aberta" à meia-noite do início do período no fuso do usuário (RN-0023, RN-0129)', async () => {
    await addEntry(FUTURE_DATE, 700)

    clock.setNow(new Date('2027-02-04T02:59:00Z'))

    const usedOnTheEve = await usedLimit()

    clock.setNow(new Date('2027-02-04T03:00:00Z'))

    const usedOnTheFirstDay = await usedLimit()

    expect(usedOnTheEve).toBe(0)
    expect(usedOnTheFirstDay).toBe(700)
  })

  it('deve manter a Fatura no limite até o fim do dia do vencimento, no fuso do usuário, e pela seguinte depois dele (RN-0023, RN-0094, RN-0129)', async () => {
    await addEntry(CLOSED_DATE, 1000)
    await addEntry(OPEN_DATE, 200)

    clock.setNow(new Date('2027-01-11T02:59:00Z'))

    const usedOnDueDate = await usedLimit()

    clock.setNow(new Date('2027-01-11T03:00:00Z'))

    const usedAfterDueDate = await usedLimit()

    expect(usedOnDueDate).toBe(1200)
    expect(usedAfterDueDate).toBe(1200)
  })

  it('deve recusar a Conta de grupo "Padrão", que não possui limite (RN-0022, RN-0023)', async () => {
    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('default-account')))

    const result = await sut.execute({ accountId: 'default-account', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    }
  })

  it('deve responder ResourceNotFoundError quando a Conta é de outro usuário (RN-0010, RN-0011)', async () => {
    await usersRepository.create(makeUser({ email: 'bia@example.com' }, new UniqueEntityID('owner-b')))

    const result = await sut.execute({ accountId: 'credit-card', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      expect(result.value.message).toBe('Conta não encontrada')
    }
  })

  it('deve responder ResourceNotFoundError quando a Conta não existe', async () => {
    const result = await sut.execute({ accountId: 'missing-account', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder ResourceNotFoundError quando o usuário não existe', async () => {
    const result = await sut.execute({ accountId: 'credit-card', ownerId: 'missing-user' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      expect(result.value.message).toBe('Usuário não encontrado')
    }
  })
})
