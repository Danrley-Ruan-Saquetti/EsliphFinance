import { Controller, Get, Query } from '@nestjs/common'
import { z } from 'zod'

import { GetCashFlowProjectionUseCase } from '@domain/dashboard/application/use-cases/get-cash-flow-projection'
import { GetCategorySpendingUseCase } from '@domain/dashboard/application/use-cases/get-category-spending'
import { GetConsolidatedBalanceUseCase } from '@domain/dashboard/application/use-cases/get-consolidated-balance'
import { GetMonthlyEvolutionUseCase } from '@domain/dashboard/application/use-cases/get-monthly-evolution'
import { GetMonthlyTotalsUseCase } from '@domain/dashboard/application/use-cases/get-monthly-totals'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { CashFlowProjectionPresenter } from '@infra/http/presenters/cash-flow-projection-presenter'
import { CategorySpendingPresenter } from '@infra/http/presenters/category-spending-presenter'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'
import { MonthlyTotalsPresenter } from '@infra/http/presenters/monthly-totals-presenter'
import { monthSchema } from '@infra/http/schemas/month-schema'

const selectedMonthQuerySchema = z.object({
  month: monthSchema.optional(),
})

type SelectedMonthQuery = z.infer<typeof selectedMonthQuerySchema>

@Controller('/dashboard')
export class DashboardController {
  constructor(
    private readonly getMonthlyTotals: GetMonthlyTotalsUseCase,
    private readonly getConsolidatedBalance: GetConsolidatedBalanceUseCase,
    private readonly getCategorySpending: GetCategorySpendingUseCase,
    private readonly getCashFlowProjection: GetCashFlowProjectionUseCase,
    private readonly getMonthlyEvolution: GetMonthlyEvolutionUseCase,
  ) {}

  @Get('/monthly-totals')
  async monthlyTotals(@Query(new ZodValidationPipe(selectedMonthQuerySchema)) query: SelectedMonthQuery, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getMonthlyTotals.execute({ ...query, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { monthlyTotals: MonthlyTotalsPresenter.toHTTP(result.value) }
  }

  @Get('/monthly-evolution')
  async monthlyEvolution(@CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getMonthlyEvolution.execute({ ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { monthlyEvolution: result.value.map(totals => MonthlyTotalsPresenter.toHTTP(totals)) }
  }

  @Get('/category-spending')
  async categorySpending(@Query(new ZodValidationPipe(selectedMonthQuerySchema)) query: SelectedMonthQuery, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getCategorySpending.execute({ ...query, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { categorySpending: CategorySpendingPresenter.toHTTP(result.value) }
  }

  @Get('/cash-flow-projection')
  async cashFlowProjection(@CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getCashFlowProjection.execute({ ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { cashFlowProjection: CashFlowProjectionPresenter.toHTTP(result.value) }
  }

  @Get('/consolidated-balance')
  async consolidatedBalance(@CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getConsolidatedBalance.execute({ ownerId: currentUser.id })

    return { consolidatedBalance: MoneyPresenter.toHTTP(result.value.consolidatedBalance) }
  }
}
