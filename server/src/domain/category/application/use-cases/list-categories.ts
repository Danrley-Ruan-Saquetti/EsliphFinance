import { Either, right } from '@core/either'
import { UseCase } from '@core/use-case'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { Category } from '@domain/category/enterprise/entities/category'

export interface ListCategoriesRequest {
  ownerId: string
  selectable?: boolean
}

export type ListCategoriesResponse = Either<never, { categories: Category[] }>

export class ListCategoriesUseCase implements UseCase<ListCategoriesRequest, ListCategoriesResponse> {
  constructor(private readonly categoriesRepository: CategoriesRepository) {}

  async execute({ ownerId, selectable = false }: ListCategoriesRequest): Promise<ListCategoriesResponse> {
    const categories = await this.categoriesRepository.findManyByOwnerId(ownerId)

    return right({ categories: selectable ? this.onlySelectable(categories) : categories })
  }

  private onlySelectable(categories: Category[]): Category[] {
    const categoriesById = new Map(categories.map(category => [category.id.toString(), category]))

    return categories.filter(category => {
      const parent = category.parentId ? categoriesById.get(category.parentId.toString()) : undefined

      return category.isSelectable(parent ?? null)
    })
  }
}
