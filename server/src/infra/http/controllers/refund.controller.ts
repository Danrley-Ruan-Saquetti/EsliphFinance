import { Body, Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common'
import { z } from 'zod'

import { RegisterRefundUseCase } from '@domain/transaction/application/use-cases/register-refund'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { RefundPresenter } from '@infra/http/presenters/refund-presenter'
import { localDateSchema } from '@infra/http/schemas/local-date-schema'
import { moneySchema } from '@infra/http/schemas/money-schema'

const transactionIdParamSchema = z.uuid('A transação deve ser um identificador válido')

const registerRefundBodySchema = z.object({
  amount: moneySchema,
  date: localDateSchema,
})

type RegisterRefundBody = z.infer<typeof registerRefundBodySchema>

@Controller('/transactions/:transactionId/refunds')
export class RefundController {
  constructor(private readonly registerRefund: RegisterRefundUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Param('transactionId', new ZodValidationPipe(transactionIdParamSchema)) transactionId: string,
    @Body(new ZodValidationPipe(registerRefundBodySchema)) body: RegisterRefundBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.registerRefund.execute({ ...body, transactionId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { refund: RefundPresenter.toHTTP(result.value.refund) }
  }
}
