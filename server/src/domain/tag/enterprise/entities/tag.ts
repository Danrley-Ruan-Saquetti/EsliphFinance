import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'

export interface TagProps {
  ownerId: UniqueEntityID
  name: string
  createdAt: Date
}

export class Tag extends Entity<TagProps> {
  static create(props: Optional<TagProps, 'createdAt'>, id?: UniqueEntityID): Tag {
    Tag.assertValidName(props.name)

    return new Tag({ ...props, createdAt: props.createdAt ?? new Date() }, id)
  }

  private static assertValidName(name: string): void {
    if (!name.trim()) {
      throw new InvariantError('O nome da tag não pode ser vazio')
    }
  }

  get ownerId(): UniqueEntityID {
    return this.props.ownerId
  }

  get name(): string {
    return this.props.name
  }

  get createdAt(): Date {
    return this.props.createdAt
  }

  isOwnedBy(userId: string): boolean {
    return this.props.ownerId.toString() === userId
  }

  hasName(name: string): boolean {
    return this.props.name.toLowerCase() === name.toLowerCase()
  }

  rename(name: string): void {
    Tag.assertValidName(name)

    this.props.name = name
  }
}
