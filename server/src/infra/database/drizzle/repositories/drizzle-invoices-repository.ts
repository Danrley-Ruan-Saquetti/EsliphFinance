import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { and, asc, desc, eq, gt, gte, lt, lte } from 'drizzle-orm'

import { LocalDate } from '@core/value-objects/local-date'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleInvoiceMapper } from '@infra/database/drizzle/mappers/drizzle-invoice-mapper'
import { invoices } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleInvoicesRepository extends InvoicesRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(invoice: Invoice): Promise<void> {
    await this.txHost.tx.insert(invoices).values(DrizzleInvoiceMapper.toPersistence(invoice))
  }

  async findById(id: string): Promise<Invoice | null> {
    const [record] = await this.txHost.tx.select().from(invoices).where(eq(invoices.id, id))

    return record ? DrizzleInvoiceMapper.toDomain(record) : null
  }

  async findByIdForUpdate(id: string): Promise<Invoice | null> {
    const [record] = await this.txHost.tx.select().from(invoices).where(eq(invoices.id, id)).for('update')

    return record ? DrizzleInvoiceMapper.toDomain(record) : null
  }

  async findManyByAccountId(accountId: string): Promise<Invoice[]> {
    const records = await this.txHost.tx.select().from(invoices).where(eq(invoices.accountId, accountId)).orderBy(desc(invoices.closingDate))

    return records.map(record => DrizzleInvoiceMapper.toDomain(record))
  }

  async findByAccountIdAndDate(accountId: string, date: LocalDate): Promise<Invoice | null> {
    const day = date.toString()
    const [record] = await this.txHost.tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.accountId, accountId), lte(invoices.periodStart, day), gte(invoices.closingDate, day)))

    return record ? DrizzleInvoiceMapper.toDomain(record) : null
  }

  async findLastClosingBefore(accountId: string, date: LocalDate): Promise<Invoice | null> {
    const [record] = await this.txHost.tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.accountId, accountId), lt(invoices.closingDate, date.toString())))
      .orderBy(desc(invoices.closingDate))
      .limit(1)

    return record ? DrizzleInvoiceMapper.toDomain(record) : null
  }

  async findFirstStartingAfter(accountId: string, date: LocalDate): Promise<Invoice | null> {
    const [record] = await this.txHost.tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.accountId, accountId), gt(invoices.periodStart, date.toString())))
      .orderBy(asc(invoices.periodStart))
      .limit(1)

    return record ? DrizzleInvoiceMapper.toDomain(record) : null
  }

  async lockManyByAccountId(accountId: string): Promise<void> {
    await this.txHost.tx.select({ id: invoices.id }).from(invoices).where(eq(invoices.accountId, accountId)).for('update')
  }

  async deleteManyByAccountId(accountId: string): Promise<void> {
    await this.txHost.tx.delete(invoices).where(eq(invoices.accountId, accountId))
  }

  async deleteManyStartingAfter(accountId: string, date: LocalDate): Promise<void> {
    await this.txHost.tx.delete(invoices).where(and(eq(invoices.accountId, accountId), gt(invoices.periodStart, date.toString())))
  }
}
