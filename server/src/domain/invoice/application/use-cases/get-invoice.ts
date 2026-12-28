import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { InvoiceSummary, summarizeInvoices } from '@domain/invoice/application/use-cases/summarize-invoices'
import { InvoicePayment } from '@domain/invoice/enterprise/entities/invoice-payment'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { findTransactionEntries, TransactionListEntry } from '@domain/transaction/application/use-cases/find-transaction-entries'
import { Refund } from '@domain/transaction/enterprise/entities/refund'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface GetInvoiceRequest {
  invoiceId: string
  ownerId: string
}

export interface InvoiceDetails {
  summary: InvoiceSummary
  entries: TransactionListEntry[]
  refunds: Refund[]
  payments: InvoicePayment[]
}

export type GetInvoiceResponse = Either<ResourceNotFoundError, InvoiceDetails>

export class GetInvoiceUseCase implements UseCase<GetInvoiceRequest, GetInvoiceResponse> {
  constructor(
    private readonly invoicesRepository: InvoicesRepository,
    private readonly invoiceTotalsRepository: InvoiceTotalsRepository,
    private readonly transactionsRepository: TransactionsRepository,
    private readonly refundsRepository: RefundsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly invoicePaymentsRepository: InvoicePaymentsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
  ) {}

  async execute({ invoiceId, ownerId }: GetInvoiceRequest): Promise<GetInvoiceResponse> {
    const user = await this.usersRepository.findById(ownerId)

    if (!user || user.isDeleted()) {
      return left(new ResourceNotFoundError('Usuário não encontrado'))
    }

    const invoice = await this.invoicesRepository.findById(invoiceId)

    if (!invoice || !invoice.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Fatura não encontrada'))
    }

    const accountId = invoice.accountId.toString()
    const today = this.clock.today(user.timeZone)
    const { start: from, closingDate: to } = invoice.period

    const accountInvoices = await this.invoicesRepository.findManyByAccountId(accountId)
    const previousInvoices = accountInvoices.filter(({ period }) => period.closingDate.isBefore(to))

    const [summary] = await summarizeInvoices(
      {
        invoiceTotalsRepository: this.invoiceTotalsRepository,
        invoicePaymentsRepository: this.invoicePaymentsRepository,
        recurrencesRepository: this.recurrencesRepository,
      },
      { ownerId, accountId, invoices: [invoice, ...previousInvoices], today },
    )

    const entries = await findTransactionEntries(this.transactionsRepository, this.recurrencesRepository, { ownerId, accountId, from, to })
    const refunds = await this.refundsRepository.findManyByAccountIdAndDateRange(accountId, from, to)
    const payments = await this.invoicePaymentsRepository.findManyByInvoiceId(invoiceId)

    return right({ summary, entries, refunds, payments })
  }
}
