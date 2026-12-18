import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Invoice, InvoiceProps } from '@domain/invoice/enterprise/entities/invoice'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'

export function makeInvoice(override: Partial<InvoiceProps> = {}, id?: UniqueEntityID): Invoice {
  return Invoice.create(
    {
      ownerId: new UniqueEntityID(),
      accountId: new UniqueEntityID(),
      period: InvoicePeriod.create({ start: LocalDate.parse('2026-11-04'), closingDate: LocalDate.parse('2026-12-03') }),
      dueDate: LocalDate.parse('2026-12-10'),
      ...override,
    },
    id,
  )
}
