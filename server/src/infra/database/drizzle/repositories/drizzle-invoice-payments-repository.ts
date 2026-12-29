import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { and, asc, eq, getTableColumns, gt, gte, inArray, lte, or, sql } from 'drizzle-orm'

import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoicePayment } from '@domain/invoice/enterprise/entities/invoice-payment'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleInvoicePaymentMapper } from '@infra/database/drizzle/mappers/drizzle-invoice-payment-mapper'
import { invoicePayments, invoices } from '@infra/database/drizzle/schemas'

const paidAmount = sql<number>`coalesce(sum(${invoicePayments.amount}), 0)::bigint`.mapWith(Number)
const belongsToInvoice = and(
  eq(invoicePayments.creditCardAccountId, invoices.accountId),
  gte(invoicePayments.invoiceReferenceDate, invoices.periodStart),
  lte(invoicePayments.invoiceReferenceDate, invoices.closingDate),
)

@Injectable()
export class DrizzleInvoicePaymentsRepository extends InvoicePaymentsRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(payment: InvoicePayment): Promise<void> {
    await this.txHost.tx.insert(invoicePayments).values(DrizzleInvoicePaymentMapper.toPersistence(payment))
  }

  async save(payment: InvoicePayment): Promise<void> {
    await this.txHost.tx
      .update(invoicePayments)
      .set(DrizzleInvoicePaymentMapper.toPersistence(payment))
      .where(eq(invoicePayments.id, payment.id.toString()))
  }

  async delete(payment: InvoicePayment): Promise<void> {
    await this.txHost.tx.delete(invoicePayments).where(eq(invoicePayments.id, payment.id.toString()))
  }

  async findById(id: string): Promise<InvoicePayment | null> {
    const [record] = await this.txHost.tx.select().from(invoicePayments).where(eq(invoicePayments.id, id))

    return record ? DrizzleInvoicePaymentMapper.toDomain(record) : null
  }

  async findManyByInvoiceId(invoiceId: string): Promise<InvoicePayment[]> {
    const records = await this.txHost.tx
      .select(getTableColumns(invoicePayments))
      .from(invoicePayments)
      .innerJoin(invoices, belongsToInvoice)
      .where(eq(invoices.id, invoiceId))
      .orderBy(asc(invoicePayments.date), asc(invoicePayments.createdAt), asc(invoicePayments.id))

    return records.map(record => DrizzleInvoicePaymentMapper.toDomain(record))
  }

  async findInvoiceReferenceDatesAfter(creditCardAccountId: string, date: LocalDate): Promise<LocalDate[]> {
    const records = await this.txHost.tx
      .selectDistinct({ date: invoicePayments.invoiceReferenceDate })
      .from(invoicePayments)
      .where(and(eq(invoicePayments.creditCardAccountId, creditCardAccountId), gt(invoicePayments.invoiceReferenceDate, date.toString())))
      .orderBy(asc(invoicePayments.invoiceReferenceDate))

    return records.map(record => LocalDate.parse(record.date))
  }

  async existsInvolvingAccountId(accountId: string): Promise<boolean> {
    const records = await this.txHost.tx
      .select({ id: invoicePayments.id })
      .from(invoicePayments)
      .where(or(eq(invoicePayments.accountId, accountId), eq(invoicePayments.creditCardAccountId, accountId)))
      .limit(1)

    return records.length > 0
  }

  async sumAmountsByInvoiceIds(invoiceIds: string[]): Promise<Map<string, Money>> {
    if (invoiceIds.length === 0) {
      return new Map()
    }

    const records = await this.txHost.tx
      .select({ invoiceId: invoices.id, paid: paidAmount })
      .from(invoices)
      .innerJoin(invoicePayments, belongsToInvoice)
      .where(inArray(invoices.id, invoiceIds))
      .groupBy(invoices.id)

    return new Map(records.map(({ invoiceId, paid }) => [invoiceId, Money.fromCents(paid)]))
  }

  async sumAmountsByAccountIds(accountIds: string[]): Promise<Money> {
    const [totals] = await this.txHost.tx.select({ paid: paidAmount }).from(invoicePayments).where(inArray(invoicePayments.accountId, accountIds))

    return Money.fromCents(totals.paid)
  }
}
