import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { summarizeInvoices } from '@domain/invoice/application/use-cases/summarize-invoices'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface GetAvailableLimitRequest {
  accountId: string
  ownerId: string
}

type GetAvailableLimitError = ResourceNotFoundError | IncompatibleAccountGroupTypeError

export type GetAvailableLimitResponse = Either<GetAvailableLimitError, { availableLimit: Money }>

export class GetAvailableLimitUseCase implements UseCase<GetAvailableLimitRequest, GetAvailableLimitResponse> {
  constructor(
    private readonly invoicesRepository: InvoicesRepository,
    private readonly invoiceTotalsRepository: InvoiceTotalsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly invoicePaymentsRepository: InvoicePaymentsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
  ) {}

  async execute({ accountId, ownerId }: GetAvailableLimitRequest): Promise<GetAvailableLimitResponse> {
    const user = await this.usersRepository.findById(ownerId)

    if (!user || user.isDeleted()) {
      return left(new ResourceNotFoundError('Usuário não encontrado'))
    }

    const account = await this.accountsRepository.findById(accountId)

    if (!account || !account.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Conta não encontrada'))
    }

    if (account.creditCardTerms === null) {
      return left(new IncompatibleAccountGroupTypeError('Somente a conta de cartão de crédito possui limite disponível'))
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

    const futureInvoiceIds = invoices.filter(invoice => invoice.isFutureOn(today)).map(({ id }) => id.toString())
    const futureInstallments = await this.invoiceTotalsRepository.sumInstallmentsByInvoiceIds(futureInvoiceIds)

    const committedAmount = summaries
      .filter(({ invoice }) => !invoice.isOverdueOn(today))
      .map(({ invoice, previousBalance, amountDue, paidAmount }) => {
        const installmentsAmount = futureInstallments.get(invoice.id.toString()) ?? Money.zero()

        return invoice.isFutureOn(today) ? installmentsAmount.add(previousBalance).subtract(paidAmount) : amountDue
      })
      .reduce((sum, amount) => sum.add(amount), Money.zero())

    return right({ availableLimit: account.creditCardTerms.limit.subtract(committedAmount) })
  }
}
