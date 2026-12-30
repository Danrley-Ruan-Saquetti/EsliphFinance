import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Put, Query } from '@nestjs/common'
import { z } from 'zod'

import { LocalDate } from '@core/value-objects/local-date'
import { ChangeBudgetLimitUseCase } from '@domain/budget/application/use-cases/change-budget-limit'
import { ChangeBudgetMonthLimitUseCase } from '@domain/budget/application/use-cases/change-budget-month-limit'
import { CreateBudgetUseCase } from '@domain/budget/application/use-cases/create-budget'
import { DeleteBudgetUseCase } from '@domain/budget/application/use-cases/delete-budget'
import { EditBudgetUseCase } from '@domain/budget/application/use-cases/edit-budget'
import { GetBudgetUseCase } from '@domain/budget/application/use-cases/get-budget'
import { ListBudgetConsumptionUseCase } from '@domain/budget/application/use-cases/list-budget-consumption'
import { ListBudgetsUseCase } from '@domain/budget/application/use-cases/list-budgets'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { BudgetConsumptionPresenter } from '@infra/http/presenters/budget-consumption-presenter'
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

const changeLimitBodySchema = createBudgetBodySchema.pick({ limitAmount: true })

const listBudgetsQuerySchema = z.object({ month: monthSchema.optional() })

type CreateBudgetBody = z.infer<typeof createBudgetBodySchema>
type EditBudgetBody = z.infer<typeof editBudgetBodySchema>
type ChangeLimitBody = z.infer<typeof changeLimitBodySchema>
type ListBudgetsQuery = z.infer<typeof listBudgetsQuerySchema>

@Controller('/budgets')
export class BudgetController {
  constructor(
    private readonly createBudget: CreateBudgetUseCase,
    private readonly listBudgets: ListBudgetsUseCase,
    private readonly listBudgetConsumption: ListBudgetConsumptionUseCase,
    private readonly getBudget: GetBudgetUseCase,
    private readonly editBudget: EditBudgetUseCase,
    private readonly changeBudgetLimit: ChangeBudgetLimitUseCase,
    private readonly changeBudgetMonthLimit: ChangeBudgetMonthLimitUseCase,
    private readonly deleteBudget: DeleteBudgetUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body(new ZodValidationPipe(createBudgetBodySchema)) body: CreateBudgetBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.createBudget.execute({ ...body, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { budget: BudgetPresenter.toHTTP(result.value) }
  }

  @Get()
  async list(@Query(new ZodValidationPipe(listBudgetsQuerySchema)) query: ListBudgetsQuery, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.listBudgets.execute({ ...query, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { budgets: result.value.budgets.map(budget => BudgetPresenter.toHTTP(budget)) }
  }

  @Get('/consumption')
  async listConsumption(@Query(new ZodValidationPipe(listBudgetsQuerySchema)) query: ListBudgetsQuery, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.listBudgetConsumption.execute({ ...query, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { budgetConsumption: BudgetConsumptionPresenter.toHTTP(result.value) }
  }

  @Get('/:budgetId')
  async get(@Param('budgetId', new ZodValidationPipe(budgetIdParamSchema)) budgetId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getBudget.execute({ budgetId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { budget: BudgetPresenter.toHTTP(result.value) }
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

    return { budget: BudgetPresenter.toHTTP(result.value) }
  }

  @Put('/:budgetId/limit-amount')
  async changeLimit(
    @Param('budgetId', new ZodValidationPipe(budgetIdParamSchema)) budgetId: string,
    @Body(new ZodValidationPipe(changeLimitBodySchema)) body: ChangeLimitBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.changeBudgetLimit.execute({ ...body, budgetId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { budget: BudgetPresenter.toHTTP(result.value) }
  }

  @Put('/:budgetId/limit-amount/:month')
  async changeMonthLimit(
    @Param('budgetId', new ZodValidationPipe(budgetIdParamSchema)) budgetId: string,
    @Param('month', new ZodValidationPipe(monthSchema)) month: LocalDate,
    @Body(new ZodValidationPipe(changeLimitBodySchema)) body: ChangeLimitBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.changeBudgetMonthLimit.execute({ ...body, budgetId, month, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { budget: BudgetPresenter.toHTTP(result.value) }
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
