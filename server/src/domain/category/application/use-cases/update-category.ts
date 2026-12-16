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

export interface UpdateCategoryRequest {
  categoryId: string
  ownerId: string
  name?: string
  nature?: CategoryNature
  icon?: string
  color?: string
  parentId?: string | null
}

type UpdateCategoryError = ResourceNotFoundError | CategoryDepthExceededError | IncompatibleCategoryNatureError | CategoryNameAlreadyInUseError

export type UpdateCategoryResponse = Either<UpdateCategoryError, { category: Category }>

export class UpdateCategoryUseCase implements UseCase<UpdateCategoryRequest, UpdateCategoryResponse> {
  constructor(private readonly categoriesRepository: CategoriesRepository) {}

  async execute({ categoryId, ownerId, name, nature, icon, color, parentId }: UpdateCategoryRequest): Promise<UpdateCategoryResponse> {
    const category = await this.categoriesRepository.findById(categoryId)

    if (!category || !category.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Categoria não encontrada'))
    }

    const targetParentId = parentId === undefined ? (category.parentId?.toString() ?? null) : parentId
    const targetNature = nature ?? category.nature
    const targetName = name ?? category.name
    const subcategories = await this.categoriesRepository.findManyByParentId(categoryId)

    const hierarchyError = await this.validateHierarchy(category, subcategories, targetParentId, targetNature)

    if (hierarchyError) {
      return left(hierarchyError)
    }

    const categoryWithSameName = await this.categoriesRepository.findByNameAmongSiblings(ownerId, targetParentId, targetName)

    if (categoryWithSameName && !categoryWithSameName.equals(category)) {
      return left(new CategoryNameAlreadyInUseError())
    }

    category.rename(targetName)
    category.changeNature(targetNature)
    category.changeIcon(icon ?? category.icon)
    category.changeColor(color ?? category.color)
    category.moveTo(targetParentId === null ? undefined : new UniqueEntityID(targetParentId))

    await this.categoriesRepository.save(category)

    return right({ category })
  }

  private async validateHierarchy(
    category: Category,
    subcategories: Category[],
    targetParentId: string | null,
    targetNature: CategoryNature,
  ): Promise<UpdateCategoryError | null> {
    const hasIncompatibleSubcategory = subcategories.some(subcategory => !Category.isSubcategoryNatureCompatible(targetNature, subcategory.nature))

    if (hasIncompatibleSubcategory) {
      return new IncompatibleCategoryNatureError('A natureza da categoria não pode ser alterada porque há subcategorias com natureza incompatível')
    }

    if (targetParentId === null) {
      return null
    }

    if (targetParentId === category.id.toString()) {
      return new CategoryDepthExceededError('Uma categoria não pode ser subcategoria de si mesma')
    }

    const parent = await this.categoriesRepository.findById(targetParentId)

    if (!parent || !parent.isOwnedBy(category.ownerId.toString())) {
      return new ResourceNotFoundError('Categoria pai não encontrada')
    }

    if (parent.isSubcategory()) {
      return new CategoryDepthExceededError()
    }

    if (subcategories.length > 0) {
      return new CategoryDepthExceededError('Uma categoria com subcategorias não pode se tornar subcategoria')
    }

    if (!Category.isSubcategoryNatureCompatible(parent.nature, targetNature)) {
      return new IncompatibleCategoryNatureError()
    }

    return null
  }
}
