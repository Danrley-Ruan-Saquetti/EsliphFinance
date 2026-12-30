import { Category } from '@domain/category/enterprise/entities/category'

export abstract class CategoriesRepository {
  abstract create(category: Category): Promise<void>
  abstract save(category: Category): Promise<void>
  abstract delete(category: Category): Promise<void>
  abstract findById(id: string): Promise<Category | null>
  abstract findByIdForUpdate(id: string): Promise<Category | null>
  abstract findByIdForKeyShare(id: string): Promise<Category | null>
  abstract findManyByOwnerId(ownerId: string): Promise<Category[]>
  abstract findManyByParentId(parentId: string): Promise<Category[]>
  abstract findByNameAmongSiblings(ownerId: string, parentId: string | null, name: string): Promise<Category | null>
}
