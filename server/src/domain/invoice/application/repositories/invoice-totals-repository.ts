import { Money } from '@core/value-objects/money'

export abstract class InvoiceTotalsRepository {
  abstract sumByInvoiceIds(invoiceIds: string[]): Promise<Map<string, Money>>
  abstract sumInstallmentsByInvoiceIds(invoiceIds: string[]): Promise<Map<string, Money>>
}
