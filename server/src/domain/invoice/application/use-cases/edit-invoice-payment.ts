import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoicePaymentWithFutureDateError } from '@domain/invoice/application/use-cases/errors/invoice-payment-with-future-date-error'
import { findPayerAccount } from '@domain/invoice/application/use-cases/find-payer-account'
import { InvoicePayment } from '@domain/invoice/enterprise/entities/invoice-payment'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface EditInvoicePaymentRequest {
  paymentId: string
  ownerId: string
  accountId?: string
  amount?: Money
  date?: LocalDate
}

type EditInvoicePaymentError = ResourceNotFoundError | IncompatibleAccountGroupTypeError | InvoicePaymentWithFutureDateError

export type EditInvoicePaymentResponse = Either<EditInvoicePaymentError, { payment: InvoicePayment }>

export class EditInvoicePaymentUseCase implements UseCase<EditInvoicePaymentRequest, EditInvoicePaymentResponse> {
  constructor(
    private readonly invoicePaymentsRepository: InvoicePaymentsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
  ) {}

  async execute({ paymentId, ownerId, accountId, amount, date }: EditInvoicePaymentRequest): Promise<EditInvoicePaymentResponse> {
    const user = await this.usersRepository.findById(ownerId)

    if (!user || user.isDeleted()) {
      return left(new ResourceNotFoundError('Usuário não encontrado'))
    }

    const payment = await this.invoicePaymentsRepository.findById(paymentId)

    if (!payment || !payment.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Pagamento não encontrado'))
    }

    if (accountId !== undefined) {
      const payerAccountResult = await findPayerAccount(this.accountsRepository, accountId, ownerId)

      if (payerAccountResult.isLeft()) {
        return left(payerAccountResult.value)
      }
    }

    if (date?.isAfter(this.clock.today(user.timeZone))) {
      return left(new InvoicePaymentWithFutureDateError())
    }

    payment.edit({
      accountId: accountId === undefined ? payment.accountId : new UniqueEntityID(accountId),
      amount: amount ?? payment.amount,
      date: date ?? payment.date,
    })

    await this.invoicePaymentsRepository.save(payment)

    return right({ payment })
  }
}
