import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { and, eq, gte, inArray, isNotNull, lte, sql } from 'drizzle-orm'

import { Money } from '@core/value-objects/money'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { invoices, refunds, transactions } from '@infra/database/drizzle/schemas'

const chargedAmount = sql<number>`sum(case when ${transactions.type} = 'income' then -${transactions.amount} else ${transactions.amount} end)::bigint`.mapWith(Number)
const refundedAmount = sql<number>`sum(${refunds.amount})::bigint`.mapWith(Number)

@Injectable()
export class DrizzleInvoiceTotalsRepository extends InvoiceTotalsRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async sumByInvoiceIds(invoiceIds: string[]): Promise<Map<string, Money>> {
    const totals = new Map<string, Money>()

    if (invoiceIds.length === 0) {
      return totals
    }

    const charges = await this.txHost.tx
      .select({ invoiceId: invoices.id, amount: chargedAmount })
      .from(invoices)
      .innerJoin(
        transactions,
        and(eq(transactions.accountId, invoices.accountId), gte(transactions.date, invoices.periodStart), lte(transactions.date, invoices.closingDate)),
      )
      .where(inArray(invoices.id, invoiceIds))
      .groupBy(invoices.id)

    const refundsByInvoice = await this.txHost.tx
      .select({ invoiceId: invoices.id, amount: refundedAmount })
      .from(invoices)
      .innerJoin(transactions, eq(transactions.accountId, invoices.accountId))
      .innerJoin(refunds, and(eq(refunds.transactionId, transactions.id), gte(refunds.date, invoices.periodStart), lte(refunds.date, invoices.closingDate)))
      .where(inArray(invoices.id, invoiceIds))
      .groupBy(invoices.id)

    for (const { invoiceId, amount } of charges) {
      totals.set(invoiceId, Money.fromCents(amount))
    }

    for (const { invoiceId, amount } of refundsByInvoice) {
      const charged = totals.get(invoiceId) ?? Money.zero()

      totals.set(invoiceId, charged.subtract(Money.fromCents(amount)))
    }

    return totals
  }

  async sumInstallmentsByInvoiceIds(invoiceIds: string[]): Promise<Map<string, Money>> {
    if (invoiceIds.length === 0) {
      return new Map()
    }

    const installments = await this.txHost.tx
      .select({ invoiceId: invoices.id, amount: chargedAmount })
      .from(invoices)
      .innerJoin(
        transactions,
        and(eq(transactions.accountId, invoices.accountId), gte(transactions.date, invoices.periodStart), lte(transactions.date, invoices.closingDate)),
      )
      .where(and(inArray(invoices.id, invoiceIds), isNotNull(transactions.installmentNumber)))
      .groupBy(invoices.id)

    return new Map(installments.map(({ invoiceId, amount }) => [invoiceId, Money.fromCents(amount)]))
  }
}
