import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { Category } from '@domain/category/enterprise/entities/category'

export class InMemoryCategoriesRepository extends CategoriesRepository {
  readonly items: Category[] = []

  create(category: Category): Promise<void> {
    this.items.push(category)

    return Promise.resolve()
  }

  save(category: Category): Promise<void> {
    const index = this.items.findIndex(item => item.equals(category))

    this.items[index] = category

    return Promise.resolve()
  }

  delete(category: Category): Promise<void> {
    const index = this.items.findIndex(item => item.equals(category))

    this.items.splice(index, 1)

    return Promise.resolve()
  }

  findById(id: string): Promise<Category | null> {
    return Promise.resolve(this.items.find(category => category.id.toString() === id) ?? null)
  }

  findByIdForUpdate(id: string): Promise<Category | null> {
    return this.findById(id)
  }

  findByIdForKeyShare(id: string): Promise<Category | null> {
    return this.findById(id)
  }

  findManyByOwnerId(ownerId: string): Promise<Category[]> {
    return Promise.resolve(this.sortByCreation(this.items.filter(category => category.isOwnedBy(ownerId))))
  }

  findManyByParentId(parentId: string): Promise<Category[]> {
    return Promise.resolve(this.sortByCreation(this.items.filter(category => category.parentId?.toString() === parentId)))
  }

  findByNameAmongSiblings(ownerId: string, parentId: string | null, name: string): Promise<Category | null> {
    const sibling = this.items.find(category => category.isOwnedBy(ownerId) && (category.parentId?.toString() ?? null) === parentId && category.hasName(name))

    return Promise.resolve(sibling ?? null)
  }

  private sortByCreation(categories: Category[]): Category[] {
    return [...categories].sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime() || (left.id.toString() < right.id.toString() ? -1 : 1))
  }
}
