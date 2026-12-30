import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { CategoryHasLinkedRecordsError } from '@domain/category/application/use-cases/errors/category-has-linked-records-error'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'

export interface DeleteCategoryRequest {
  categoryId: string
  ownerId: string
}

export type DeleteCategoryResponse = Either<ResourceNotFoundError | CategoryHasLinkedRecordsError, null>

export class DeleteCategoryUseCase implements UseCase<DeleteCategoryRequest, DeleteCategoryResponse> {
  constructor(
    private readonly categoriesRepository: CategoriesRepository,
    private readonly transactionsRepository: TransactionsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
    private readonly budgetsRepository: BudgetsRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute({ categoryId, ownerId }: DeleteCategoryRequest): Promise<DeleteCategoryResponse> {
    return this.unitOfWork.run(async () => {
      const category = await this.categoriesRepository.findByIdForUpdate(categoryId)

      if (!category || !category.isOwnedBy(ownerId)) {
        return left(new ResourceNotFoundError('Categoria não encontrada'))
      }

      const recurrences = await this.recurrencesRepository.findManyStandardByCategoryId(categoryId)
      const error = (await this.validateTransactions(categoryId, recurrences)) ?? (await this.validateOtherLinks(categoryId))

      if (error) {
        return left(error)
      }

      for (const recurrence of recurrences) {
        await this.recurrencesRepository.delete(recurrence)
      }

      await this.categoriesRepository.delete(category)

      return right(null)
    })
  }

  private async validateTransactions(categoryId: string, recurrences: Recurrence[]): Promise<CategoryHasLinkedRecordsError | null> {
    const hasTransactions =
      (await this.transactionsRepository.existsByCategoryId(categoryId)) || recurrences.some(recurrence => recurrence.hasUnsavedOccurrences())

    if (hasTransactions) {
      return new CategoryHasLinkedRecordsError('A categoria não pode ser excluída porque possui transações vinculadas; ela pode ser arquivada')
    }

    for (const { id } of recurrences) {
      if (await this.transactionsRepository.existsByRecurrenceId(id.toString())) {
        return new CategoryHasLinkedRecordsError(
          'A categoria não pode ser excluída porque uma transação de outra categoria pertence a uma repetição dela; ela pode ser arquivada',
        )
      }
    }

    return null
  }

  private async validateOtherLinks(categoryId: string): Promise<CategoryHasLinkedRecordsError | null> {
    const subcategories = await this.categoriesRepository.findManyByParentId(categoryId)

    if (subcategories.length > 0) {
      return new CategoryHasLinkedRecordsError('A categoria não pode ser excluída porque possui subcategorias vinculadas; ela pode ser arquivada')
    }

    if (await this.budgetsRepository.findByCategoryId(categoryId)) {
      return new CategoryHasLinkedRecordsError('A categoria não pode ser excluída porque possui um orçamento vinculado; ela pode ser arquivada')
    }

    return null
  }
}
