import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { InvoiceSummary, summarizeInvoices } from '@domain/invoice/application/use-cases/summarize-invoices'
import { InvoicePayment } from '@domain/invoice/enterprise/entities/invoice-payment'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { Refund } from '@domain/transaction/enterprise/entities/refund'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface GetInvoiceRequest {
  invoiceId: string
  ownerId: string
}

export interface InvoiceDetails {
  summary: InvoiceSummary
  transactions: Transaction[]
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
    const { start: from, closingDate: to } = invoice.period

    const accountInvoices = await this.invoicesRepository.findManyByAccountId(accountId)
    const previousInvoices = accountInvoices.filter(({ period }) => period.closingDate.isBefore(to))
    const invoicesUntilThis = [invoice, ...previousInvoices]
    const today = this.clock.today(user.timeZone)
    const [summary] = await summarizeInvoices(this.invoiceTotalsRepository, this.invoicePaymentsRepository, invoicesUntilThis, today)

    const transactions = await this.transactionsRepository.findMany({ ownerId, accountId, from, to })
    const refunds = await this.refundsRepository.findManyByAccountIdAndDateRange(accountId, from, to)
    const payments = await this.invoicePaymentsRepository.findManyByInvoiceId(invoiceId)

    return right({ summary, transactions, refunds, payments })
  }
}
