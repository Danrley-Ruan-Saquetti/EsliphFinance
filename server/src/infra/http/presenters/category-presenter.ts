import { Category } from '@domain/category/enterprise/entities/category'

export class CategoryPresenter {
  static toHTTP(category: Category) {
    return {
      id: category.id.toString(),
      name: category.name,
      nature: category.nature,
      icon: category.icon,
      color: category.color,
      parentId: category.parentId?.toString() ?? null,
      createdAt: category.createdAt.toISOString(),
      archivedAt: category.archivedAt?.toISOString() ?? null,
    }
  }
}
