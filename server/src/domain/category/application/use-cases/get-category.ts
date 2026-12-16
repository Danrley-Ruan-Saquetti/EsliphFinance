import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { Category } from '@domain/category/enterprise/entities/category'

export interface GetCategoryRequest {
  categoryId: string
  ownerId: string
}

export type GetCategoryResponse = Either<ResourceNotFoundError, { category: Category }>

export class GetCategoryUseCase implements UseCase<GetCategoryRequest, GetCategoryResponse> {
  constructor(private readonly categoriesRepository: CategoriesRepository) {}

  async execute({ categoryId, ownerId }: GetCategoryRequest): Promise<GetCategoryResponse> {
    const category = await this.categoriesRepository.findById(categoryId)

    if (!category || !category.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Categoria não encontrada'))
    }

    return right({ category })
  }
}
