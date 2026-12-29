import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'

export interface CategoryProps {
  ownerId: UniqueEntityID
  name: string
  nature: CategoryNature
  icon: string
  color: string
  parentId?: UniqueEntityID
  archivedAt?: Date
  createdAt: Date
}

export class Category extends Entity<CategoryProps> {
  static create(props: Optional<CategoryProps, 'createdAt'>, id?: UniqueEntityID): Category {
    Category.assertNotBlank(props.name, 'O nome da categoria não pode ser vazio')
    Category.assertNotBlank(props.icon, 'O ícone da categoria não pode ser vazio')
    Category.assertNotBlank(props.color, 'A cor da categoria não pode ser vazia')

    return new Category({ ...props, createdAt: props.createdAt ?? new Date() }, id)
  }

  static isSubcategoryNatureCompatible(parentNature: CategoryNature, subcategoryNature: CategoryNature): boolean {
    return parentNature === CategoryNature.Both || parentNature === subcategoryNature
  }

  private static assertNotBlank(value: string, message: string): void {
    if (!value.trim()) {
      throw new InvariantError(message)
    }
  }

  get ownerId(): UniqueEntityID {
    return this.props.ownerId
  }

  get name(): string {
    return this.props.name
  }

  get nature(): CategoryNature {
    return this.props.nature
  }

  get icon(): string {
    return this.props.icon
  }

  get color(): string {
    return this.props.color
  }

  get parentId(): UniqueEntityID | undefined {
    return this.props.parentId
  }

  get createdAt(): Date {
    return this.props.createdAt
  }

  get archivedAt(): Date | undefined {
    return this.props.archivedAt
  }

  isOwnedBy(userId: string): boolean {
    return this.props.ownerId.toString() === userId
  }

  isSubcategory(): boolean {
    return this.props.parentId !== undefined
  }

  hasName(name: string): boolean {
    return this.props.name.toLowerCase() === name.toLowerCase()
  }

  rename(name: string): void {
    Category.assertNotBlank(name, 'O nome da categoria não pode ser vazio')

    this.props.name = name
  }

  changeNature(nature: CategoryNature): void {
    this.props.nature = nature
  }

  changeIcon(icon: string): void {
    Category.assertNotBlank(icon, 'O ícone da categoria não pode ser vazio')

    this.props.icon = icon
  }

  changeColor(color: string): void {
    Category.assertNotBlank(color, 'A cor da categoria não pode ser vazia')

    this.props.color = color
  }

  moveTo(parentId: UniqueEntityID | undefined): void {
    this.props.parentId = parentId
  }

  isArchived(): boolean {
    return this.props.archivedAt !== undefined
  }

  isSelectable(parent: Category | null): boolean {
    return !this.isArchived() && !parent?.isArchived()
  }

  archive(at: Date): void {
    this.props.archivedAt ??= at
  }

  unarchive(): void {
    this.props.archivedAt = undefined
  }
}
