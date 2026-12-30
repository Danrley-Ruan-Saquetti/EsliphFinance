import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { Category } from '@domain/category/enterprise/entities/category'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { StatusTotals, TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { addStatusTotals, sumExpensesByCategory } from '@domain/transaction/application/use-cases/sum-expenses-by-category'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface GetCategorySpendingRequest {
  ownerId: string
  month?: LocalDate
}

export interface SubcategorySpending extends StatusTotals {
  category: Category
}

export interface RootCategorySpending extends SubcategorySpending {
  subcategories: SubcategorySpending[]
}

export interface CategorySpending {
  month: LocalDate
  categories: RootCategorySpending[]
}

export type GetCategorySpendingResponse = Either<ResourceNotFoundError, CategorySpending>

export class GetCategorySpendingUseCase implements UseCase<GetCategorySpendingRequest, GetCategorySpendingResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly refundsRepository: RefundsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
    private readonly categoriesRepository: CategoriesRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
  ) {}

  async execute({ ownerId, month }: GetCategorySpendingRequest): Promise<GetCategorySpendingResponse> {
    const user = await this.usersRepository.findById(ownerId)

    if (!user || user.isDeleted()) {
      return left(new ResourceNotFoundError('Usuário não encontrado'))
    }

    const selectedMonth = month ?? this.clock.today(user.timeZone)
    const from = selectedMonth.startOfMonth()
    const to = selectedMonth.endOfMonth()

    const totalsByCategoryId = await sumExpensesByCategory(
      { transactionsRepository: this.transactionsRepository, refundsRepository: this.refundsRepository, recurrencesRepository: this.recurrencesRepository },
      { ownerId, from, to },
    )
    const categories = await this.categoriesRepository.findManyByOwnerId(ownerId)

    return right({ month: from, categories: groupByRootCategory(categories, totalsByCategoryId) })
  }
}

function groupByRootCategory(categories: Category[], totalsByCategoryId: Map<string, StatusTotals>): RootCategorySpending[] {
  const subcategoriesByParentId = groupSubcategoriesByParentId(categories, totalsByCategoryId)
  const rootCategories = categories.filter(category => !category.isSubcategory())

  return rootCategories.flatMap(category => {
    const ownTotals = totalsByCategoryId.get(category.id.toString())
    const subcategories = subcategoriesByParentId.get(category.id.toString()) ?? []

    if (!ownTotals && subcategories.length === 0) {
      return []
    }

    const { settled, planned } = subcategories.reduce<StatusTotals>(addStatusTotals, ownTotals ?? { settled: Money.zero(), planned: Money.zero() })

    return [{ category, settled, planned, subcategories }]
  })
}

function groupSubcategoriesByParentId(categories: Category[], totalsByCategoryId: Map<string, StatusTotals>): Map<string, SubcategorySpending[]> {
  const subcategoriesByParentId = new Map<string, SubcategorySpending[]>()

  for (const category of categories) {
    const parentId = category.parentId?.toString()
    const totals = totalsByCategoryId.get(category.id.toString())

    if (parentId === undefined || totals === undefined) {
      continue
    }

    const siblings = subcategoriesByParentId.get(parentId) ?? []

    siblings.push({ category, ...totals })
    subcategoriesByParentId.set(parentId, siblings)
  }

  return subcategoriesByParentId
}
