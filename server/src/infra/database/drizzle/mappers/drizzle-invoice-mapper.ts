import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Invoice } from '@domain/invoice/enterprise/entities/invoice'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'
import { invoices } from '@infra/database/drizzle/schemas'

export class DrizzleInvoiceMapper {
  static toDomain(record: typeof invoices.$inferSelect): Invoice {
    return Invoice.create(
      {
        ownerId: new UniqueEntityID(record.ownerId),
        accountId: new UniqueEntityID(record.accountId),
        period: InvoicePeriod.create({ start: LocalDate.parse(record.periodStart), closingDate: LocalDate.parse(record.closingDate) }),
        dueDate: LocalDate.parse(record.dueDate),
        createdAt: record.createdAt,
      },
      new UniqueEntityID(record.id),
    )
  }

  static toPersistence(invoice: Invoice): typeof invoices.$inferInsert {
    return {
      id: invoice.id.toString(),
      ownerId: invoice.ownerId.toString(),
      accountId: invoice.accountId.toString(),
      periodStart: invoice.period.start.toString(),
      closingDate: invoice.period.closingDate.toString(),
      dueDate: invoice.dueDate.toString(),
      createdAt: invoice.createdAt,
    }
  }
}
