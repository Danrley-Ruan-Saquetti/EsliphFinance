import { Body, Controller, Delete, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common'
import { z } from 'zod'

import { DeleteBalanceAdjustmentUseCase } from '@domain/transaction/application/use-cases/delete-balance-adjustment'
import { EditBalanceAdjustmentUseCase } from '@domain/transaction/application/use-cases/edit-balance-adjustment'
import { RegisterBalanceAdjustmentUseCase } from '@domain/transaction/application/use-cases/register-balance-adjustment'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { BalanceAdjustmentPresenter } from '@infra/http/presenters/balance-adjustment-presenter'
import { localDateSchema } from '@infra/http/schemas/local-date-schema'
import { moneySchema } from '@infra/http/schemas/money-schema'

const balanceAdjustmentIdParamSchema = z.uuid('O ajuste de saldo deve ser um identificador válido')

const registerBalanceAdjustmentBodySchema = z.object({
  accountId: z.uuid('A conta deve ser um identificador válido'),
  actualBalance: moneySchema,
})

const editBalanceAdjustmentBodySchema = z.object({
  amount: moneySchema.optional(),
  date: localDateSchema.optional(),
})

type RegisterBalanceAdjustmentBody = z.infer<typeof registerBalanceAdjustmentBodySchema>
type EditBalanceAdjustmentBody = z.infer<typeof editBalanceAdjustmentBodySchema>

@Controller('/balance-adjustments')
export class BalanceAdjustmentController {
  constructor(
    private readonly registerBalanceAdjustment: RegisterBalanceAdjustmentUseCase,
    private readonly editBalanceAdjustment: EditBalanceAdjustmentUseCase,
    private readonly deleteBalanceAdjustment: DeleteBalanceAdjustmentUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body(new ZodValidationPipe(registerBalanceAdjustmentBodySchema)) body: RegisterBalanceAdjustmentBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.registerBalanceAdjustment.execute({ ...body, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { balanceAdjustment: BalanceAdjustmentPresenter.toHTTP(result.value.balanceAdjustment) }
  }

  @Patch('/:balanceAdjustmentId')
  async edit(
    @Param('balanceAdjustmentId', new ZodValidationPipe(balanceAdjustmentIdParamSchema)) balanceAdjustmentId: string,
    @Body(new ZodValidationPipe(editBalanceAdjustmentBodySchema)) body: EditBalanceAdjustmentBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.editBalanceAdjustment.execute({ ...body, balanceAdjustmentId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { balanceAdjustment: BalanceAdjustmentPresenter.toHTTP(result.value.balanceAdjustment) }
  }

  @Delete('/:balanceAdjustmentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('balanceAdjustmentId', new ZodValidationPipe(balanceAdjustmentIdParamSchema)) balanceAdjustmentId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<void> {
    const result = await this.deleteBalanceAdjustment.execute({ balanceAdjustmentId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }
}
