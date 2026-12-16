import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { CategoryDepthExceededError } from '@domain/category/application/use-cases/errors/category-depth-exceeded-error'
import { CategoryNameAlreadyInUseError } from '@domain/category/application/use-cases/errors/category-name-already-in-use-error'
import { IncompatibleCategoryNatureError } from '@domain/category/application/use-cases/errors/incompatible-category-nature-error'
import { Category } from '@domain/category/enterprise/entities/category'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'

export interface CreateCategoryRequest {
  ownerId: string
  name: string
  nature: CategoryNature
  icon: string
  color: string
  parentId?: string
}

export type CreateCategoryResponse = Either<
  ResourceNotFoundError | CategoryDepthExceededError | IncompatibleCategoryNatureError | CategoryNameAlreadyInUseError,
  { category: Category }
>

export class CreateCategoryUseCase implements UseCase<CreateCategoryRequest, CreateCategoryResponse> {
  constructor(private readonly categoriesRepository: CategoriesRepository) {}

  async execute({ ownerId, name, nature, icon, color, parentId }: CreateCategoryRequest): Promise<CreateCategoryResponse> {
    if (parentId !== undefined) {
      const parent = await this.categoriesRepository.findById(parentId)

      if (!parent || !parent.isOwnedBy(ownerId)) {
        return left(new ResourceNotFoundError('Categoria pai não encontrada'))
      }

      if (parent.isSubcategory()) {
        return left(new CategoryDepthExceededError())
      }

      if (!Category.isSubcategoryNatureCompatible(parent.nature, nature)) {
        return left(new IncompatibleCategoryNatureError())
      }
    }

    const categoryWithSameName = await this.categoriesRepository.findByNameAmongSiblings(ownerId, parentId ?? null, name)

    if (categoryWithSameName) {
      return left(new CategoryNameAlreadyInUseError())
    }

    const category = Category.create({
      ownerId: new UniqueEntityID(ownerId),
      name,
      nature,
      icon,
      color,
      parentId: parentId === undefined ? undefined : new UniqueEntityID(parentId),
    })

    await this.categoriesRepository.create(category)

    return right({ category })
  }
}
