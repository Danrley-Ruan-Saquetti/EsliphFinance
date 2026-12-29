import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { CategoryAlreadyHasBudgetError } from '@domain/budget/application/use-cases/errors/category-already-has-budget-error'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { IncompatibleCategoryNatureError } from '@domain/category/application/use-cases/errors/incompatible-category-nature-error'
import { Category } from '@domain/category/enterprise/entities/category'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'

export type CategoryUnavailableForBudgetError = ResourceNotFoundError | IncompatibleCategoryNatureError | CategoryAlreadyHasBudgetError

export async function findCategoryAvailableForBudget(
  categoriesRepository: CategoriesRepository,
  budgetsRepository: BudgetsRepository,
  categoryId: string,
  ownerId: string,
): Promise<Either<CategoryUnavailableForBudgetError, Category>> {
  const category = await categoriesRepository.findById(categoryId)

  if (!category || !category.isOwnedBy(ownerId)) {
    return left(new ResourceNotFoundError('Categoria não encontrada'))
  }

  if (category.nature === CategoryNature.Income) {
    return left(new IncompatibleCategoryNatureError('O orçamento não aceita categoria de natureza "Receita"'))
  }

  const existingBudget = await budgetsRepository.findByCategoryId(categoryId)

  if (existingBudget) {
    return left(new CategoryAlreadyHasBudgetError())
  }

  return right(category)
}
