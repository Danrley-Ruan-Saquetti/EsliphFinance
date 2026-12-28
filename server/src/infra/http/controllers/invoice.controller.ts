import { Controller, Get, Param, Query } from '@nestjs/common'
import { z } from 'zod'

import { GetInvoiceUseCase } from '@domain/invoice/application/use-cases/get-invoice'
import { ListInvoicesUseCase } from '@domain/invoice/application/use-cases/list-invoices'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { InvoicePaymentPresenter } from '@infra/http/presenters/invoice-payment-presenter'
import { InvoicePresenter } from '@infra/http/presenters/invoice-presenter'
import { RefundPresenter } from '@infra/http/presenters/refund-presenter'
import { TransactionPresenter } from '@infra/http/presenters/transaction-presenter'

const invoiceIdParamSchema = z.uuid('A fatura deve ser um identificador válido')

const listInvoicesQuerySchema = z.object({
  accountId: z.uuid('A conta deve ser um identificador válido'),
})

type ListInvoicesQuery = z.infer<typeof listInvoicesQuerySchema>

@Controller('/invoices')
export class InvoiceController {
  constructor(
    private readonly listInvoices: ListInvoicesUseCase,
    private readonly getInvoice: GetInvoiceUseCase,
  ) {}

  @Get()
  async list(@Query(new ZodValidationPipe(listInvoicesQuerySchema)) query: ListInvoicesQuery, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.listInvoices.execute({ ...query, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { invoices: result.value.invoices.map(summary => InvoicePresenter.toHTTP(summary)) }
  }

  @Get('/:invoiceId')
  async get(@Param('invoiceId', new ZodValidationPipe(invoiceIdParamSchema)) invoiceId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getInvoice.execute({ invoiceId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    const { summary, transactions, refunds, payments } = result.value

    return {
      invoice: InvoicePresenter.toHTTP(summary),
      transactions: transactions.map(transaction => TransactionPresenter.toHTTP(transaction)),
      refunds: refunds.map(refund => RefundPresenter.toHTTP(refund)),
      payments: payments.map(payment => InvoicePaymentPresenter.toHTTP(payment)),
    }
  }
}
