import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common'
import { z } from 'zod'

import { CreateBudgetUseCase } from '@domain/budget/application/use-cases/create-budget'
import { DeleteBudgetUseCase } from '@domain/budget/application/use-cases/delete-budget'
import { EditBudgetUseCase } from '@domain/budget/application/use-cases/edit-budget'
import { GetBudgetUseCase } from '@domain/budget/application/use-cases/get-budget'
import { ListBudgetsUseCase } from '@domain/budget/application/use-cases/list-budgets'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { BudgetPresenter } from '@infra/http/presenters/budget-presenter'
import { moneySchema } from '@infra/http/schemas/money-schema'
import { monthSchema } from '@infra/http/schemas/month-schema'

const budgetIdParamSchema = z.uuid('O orçamento deve ser um identificador válido')

const createBudgetBodySchema = z.object({
  categoryId: z.uuid('A categoria deve ser um identificador válido'),
  startMonth: monthSchema,
  limitAmount: moneySchema,
})

const editBudgetBodySchema = createBudgetBodySchema.omit({ limitAmount: true }).partial()

const listBudgetsQuerySchema = z.object({ month: monthSchema.optional() })

type CreateBudgetBody = z.infer<typeof createBudgetBodySchema>
type EditBudgetBody = z.infer<typeof editBudgetBodySchema>
type ListBudgetsQuery = z.infer<typeof listBudgetsQuerySchema>

@Controller('/budgets')
export class BudgetController {
  constructor(
    private readonly createBudget: CreateBudgetUseCase,
    private readonly listBudgets: ListBudgetsUseCase,
    private readonly getBudget: GetBudgetUseCase,
    private readonly editBudget: EditBudgetUseCase,
    private readonly deleteBudget: DeleteBudgetUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body(new ZodValidationPipe(createBudgetBodySchema)) body: CreateBudgetBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.createBudget.execute({ ...body, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { budget: BudgetPresenter.toHTTP(result.value.budget) }
  }

  @Get()
  async list(@Query(new ZodValidationPipe(listBudgetsQuerySchema)) query: ListBudgetsQuery, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.listBudgets.execute({ ...query, ownerId: currentUser.id })

    return { budgets: result.value.budgets.map(budget => BudgetPresenter.toHTTP(budget)) }
  }

  @Get('/:budgetId')
  async get(@Param('budgetId', new ZodValidationPipe(budgetIdParamSchema)) budgetId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getBudget.execute({ budgetId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { budget: BudgetPresenter.toHTTP(result.value.budget) }
  }

  @Patch('/:budgetId')
  async edit(
    @Param('budgetId', new ZodValidationPipe(budgetIdParamSchema)) budgetId: string,
    @Body(new ZodValidationPipe(editBudgetBodySchema)) body: EditBudgetBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.editBudget.execute({ ...body, budgetId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { budget: BudgetPresenter.toHTTP(result.value.budget) }
  }

  @Delete('/:budgetId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param('budgetId', new ZodValidationPipe(budgetIdParamSchema)) budgetId: string, @CurrentUser() currentUser: AuthenticatedUser): Promise<void> {
    const result = await this.deleteBudget.execute({ budgetId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }
}
