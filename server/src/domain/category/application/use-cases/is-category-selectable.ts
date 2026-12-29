import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { Category } from '@domain/category/enterprise/entities/category'

export async function isCategorySelectable(categoriesRepository: CategoriesRepository, category: Category): Promise<boolean> {
  const parent = category.parentId ? await categoriesRepository.findById(category.parentId.toString()) : null

  return category.isSelectable(parent)
}
