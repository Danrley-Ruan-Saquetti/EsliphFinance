import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { InvoicePaymentWithFutureDateError } from '@domain/invoice/application/use-cases/errors/invoice-payment-with-future-date-error'
import { findPayerAccount } from '@domain/invoice/application/use-cases/find-payer-account'
import { InvoicePayment } from '@domain/invoice/enterprise/entities/invoice-payment'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface RegisterInvoicePaymentRequest {
  invoiceId: string
  ownerId: string
  accountId: string
  amount: Money
  date: LocalDate
}

type RegisterInvoicePaymentError = ResourceNotFoundError | IncompatibleAccountGroupTypeError | InvoicePaymentWithFutureDateError

export type RegisterInvoicePaymentResponse = Either<RegisterInvoicePaymentError, { payment: InvoicePayment }>

export class RegisterInvoicePaymentUseCase implements UseCase<RegisterInvoicePaymentRequest, RegisterInvoicePaymentResponse> {
  constructor(
    private readonly invoicesRepository: InvoicesRepository,
    private readonly invoicePaymentsRepository: InvoicePaymentsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute({ invoiceId, ownerId, accountId, amount, date }: RegisterInvoicePaymentRequest): Promise<RegisterInvoicePaymentResponse> {
    return this.unitOfWork.run(async () => {
      const user = await this.usersRepository.findById(ownerId)

      if (!user || user.isDeleted()) {
        return left(new ResourceNotFoundError('Usuário não encontrado'))
      }

      const invoice = await this.invoicesRepository.findByIdForUpdate(invoiceId)

      if (!invoice || !invoice.isOwnedBy(ownerId)) {
        return left(new ResourceNotFoundError('Fatura não encontrada'))
      }

      const payerAccountResult = await findPayerAccount(this.accountsRepository, accountId, ownerId)

      if (payerAccountResult.isLeft()) {
        return left(payerAccountResult.value)
      }

      if (date.isAfter(this.clock.today(user.timeZone))) {
        return left(new InvoicePaymentWithFutureDateError())
      }

      const payment = InvoicePayment.create({
        ownerId: invoice.ownerId,
        creditCardAccountId: invoice.accountId,
        invoiceReferenceDate: invoice.period.middleDate,
        accountId: payerAccountResult.value.id,
        amount,
        date,
      })

      await this.invoicePaymentsRepository.create(payment)

      return right({ payment })
    })
  }
}
