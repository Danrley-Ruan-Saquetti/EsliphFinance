import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { Category } from '@domain/category/enterprise/entities/category'

export async function isCategorySelectable(categoriesRepository: CategoriesRepository, category: Category): Promise<boolean> {
  if (category.isArchived()) {
    return false
  }
  if (!category.parentId) {
    return true
  }

  const parent = await categoriesRepository.findById(category.parentId.toString())

  return !parent?.isArchived()
}
