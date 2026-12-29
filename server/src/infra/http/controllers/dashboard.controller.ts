import { Controller, Get, Query } from '@nestjs/common'
import { z } from 'zod'

import { GetMonthlyTotalsUseCase } from '@domain/dashboard/application/use-cases/get-monthly-totals'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { MonthlyTotalsPresenter } from '@infra/http/presenters/monthly-totals-presenter'
import { monthSchema } from '@infra/http/schemas/month-schema'

const monthlyTotalsQuerySchema = z.object({
  month: monthSchema.optional(),
})

type MonthlyTotalsQuery = z.infer<typeof monthlyTotalsQuerySchema>

@Controller('/dashboard')
export class DashboardController {
  constructor(private readonly getMonthlyTotals: GetMonthlyTotalsUseCase) {}

  @Get('/monthly-totals')
  async monthlyTotals(@Query(new ZodValidationPipe(monthlyTotalsQuerySchema)) query: MonthlyTotalsQuery, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getMonthlyTotals.execute({ ...query, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { monthlyTotals: MonthlyTotalsPresenter.toHTTP(result.value) }
  }
}
