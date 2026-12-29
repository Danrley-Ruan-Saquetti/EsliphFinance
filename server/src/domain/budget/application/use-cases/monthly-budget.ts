import { LocalDate } from '@core/value-objects/local-date'
import { Budget } from '@domain/budget/enterprise/entities/budget'

export interface MonthlyBudget {
  budget: Budget
  month: LocalDate
}
