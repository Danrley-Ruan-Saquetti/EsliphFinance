import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Category, CategoryProps } from '@domain/category/enterprise/entities/category'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'

export function makeCategory(override: Partial<CategoryProps> = {}, id?: UniqueEntityID): Category {
  return Category.create(
    { ownerId: new UniqueEntityID(), name: 'Alimentação', nature: CategoryNature.Expense, icon: 'utensils', color: '#ff8800', ...override },
    id,
  )
}
