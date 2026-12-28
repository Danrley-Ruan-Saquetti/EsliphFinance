import { Body, Controller, Delete, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common'
import { z } from 'zod'

import { DeleteInvoicePaymentUseCase } from '@domain/invoice/application/use-cases/delete-invoice-payment'
import { EditInvoicePaymentUseCase } from '@domain/invoice/application/use-cases/edit-invoice-payment'
import { RegisterInvoicePaymentUseCase } from '@domain/invoice/application/use-cases/register-invoice-payment'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { InvoicePaymentPresenter } from '@infra/http/presenters/invoice-payment-presenter'
import { localDateSchema } from '@infra/http/schemas/local-date-schema'
import { moneySchema } from '@infra/http/schemas/money-schema'

const invoiceIdParamSchema = z.uuid('A fatura deve ser um identificador válido')
const paymentIdParamSchema = z.uuid('O pagamento deve ser um identificador válido')

const registerInvoicePaymentBodySchema = z.object({
  accountId: z.uuid('A conta deve ser um identificador válido'),
  amount: moneySchema,
  date: localDateSchema,
})

const editInvoicePaymentBodySchema = registerInvoicePaymentBodySchema.partial()

type RegisterInvoicePaymentBody = z.infer<typeof registerInvoicePaymentBodySchema>
type EditInvoicePaymentBody = z.infer<typeof editInvoicePaymentBodySchema>

@Controller()
export class InvoicePaymentController {
  constructor(
    private readonly registerInvoicePayment: RegisterInvoicePaymentUseCase,
    private readonly editInvoicePayment: EditInvoicePaymentUseCase,
    private readonly deleteInvoicePayment: DeleteInvoicePaymentUseCase,
  ) {}

  @Post('/invoices/:invoiceId/payments')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Param('invoiceId', new ZodValidationPipe(invoiceIdParamSchema)) invoiceId: string,
    @Body(new ZodValidationPipe(registerInvoicePaymentBodySchema)) body: RegisterInvoicePaymentBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.registerInvoicePayment.execute({ ...body, invoiceId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { payment: InvoicePaymentPresenter.toHTTP(result.value.payment) }
  }

  @Patch('/invoice-payments/:paymentId')
  async edit(
    @Param('paymentId', new ZodValidationPipe(paymentIdParamSchema)) paymentId: string,
    @Body(new ZodValidationPipe(editInvoicePaymentBodySchema)) body: EditInvoicePaymentBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.editInvoicePayment.execute({ ...body, paymentId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { payment: InvoicePaymentPresenter.toHTTP(result.value.payment) }
  }

  @Delete('/invoice-payments/:paymentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param('paymentId', new ZodValidationPipe(paymentIdParamSchema)) paymentId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.deleteInvoicePayment.execute({ paymentId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }
}
