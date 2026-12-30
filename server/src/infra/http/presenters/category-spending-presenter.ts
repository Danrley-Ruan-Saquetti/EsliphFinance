import { CategorySpending, SubcategorySpending } from '@domain/dashboard/application/use-cases/get-category-spending'
import { CategoryPresenter } from '@infra/http/presenters/category-presenter'
import { MonthPresenter } from '@infra/http/presenters/month-presenter'
import { StatusTotalsPresenter } from '@infra/http/presenters/status-totals-presenter'

export class CategorySpendingPresenter {
  static toHTTP({ month, categories }: CategorySpending) {
    return {
      month: MonthPresenter.toHTTP(month),
      categories: categories.map(({ subcategories, ...spending }) => ({
        ...CategorySpendingPresenter.spendingToHTTP(spending),
        subcategories: subcategories.map(subcategory => CategorySpendingPresenter.spendingToHTTP(subcategory)),
      })),
    }
  }

  private static spendingToHTTP({ category, settled, planned }: SubcategorySpending) {
    return {
      category: CategoryPresenter.toHTTP(category),
      ...StatusTotalsPresenter.toHTTP({ settled, planned }),
    }
  }
}
