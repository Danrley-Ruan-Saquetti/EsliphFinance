import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { InvoiceSummary, summarizeInvoices } from '@domain/invoice/application/use-cases/summarize-invoices'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface ListInvoicesRequest {
  accountId: string
  ownerId: string
}

type ListInvoicesError = ResourceNotFoundError | IncompatibleAccountGroupTypeError

export type ListInvoicesResponse = Either<ListInvoicesError, { invoices: InvoiceSummary[] }>

export class ListInvoicesUseCase implements UseCase<ListInvoicesRequest, ListInvoicesResponse> {
  constructor(
    private readonly invoicesRepository: InvoicesRepository,
    private readonly invoiceTotalsRepository: InvoiceTotalsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly invoicePaymentsRepository: InvoicePaymentsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
  ) {}

  async execute({ accountId, ownerId }: ListInvoicesRequest): Promise<ListInvoicesResponse> {
    const user = await this.usersRepository.findById(ownerId)

    if (!user || user.isDeleted()) {
      return left(new ResourceNotFoundError('Usuário não encontrado'))
    }

    const account = await this.accountsRepository.findById(accountId)

    if (!account || !account.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Conta não encontrada'))
    }

    if (account.creditCardTerms === null) {
      return left(new IncompatibleAccountGroupTypeError('Somente a conta de cartão de crédito possui faturas'))
    }

    const invoices = await this.invoicesRepository.findManyByAccountId(accountId)
    const today = this.clock.today(user.timeZone)

    const summaries = await summarizeInvoices(
      {
        invoiceTotalsRepository: this.invoiceTotalsRepository,
        invoicePaymentsRepository: this.invoicePaymentsRepository,
        recurrencesRepository: this.recurrencesRepository,
      },
      { ownerId, accountId, invoices, today },
    )

    return right({ invoices: summaries })
  }
}
