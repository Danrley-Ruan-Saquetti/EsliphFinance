import { Either, right } from '@core/either'
import { UseCase } from '@core/use-case'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { Category } from '@domain/category/enterprise/entities/category'

export interface ListCategoriesRequest {
  ownerId: string
}

export type ListCategoriesResponse = Either<never, { categories: Category[] }>

export class ListCategoriesUseCase implements UseCase<ListCategoriesRequest, ListCategoriesResponse> {
  constructor(private readonly categoriesRepository: CategoriesRepository) {}

  async execute({ ownerId }: ListCategoriesRequest): Promise<ListCategoriesResponse> {
    const categories = await this.categoriesRepository.findManyByOwnerId(ownerId)

    return right({ categories })
  }
}
