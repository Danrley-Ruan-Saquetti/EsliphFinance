import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Optional } from '@core/types/optional'

export interface RefreshTokenProps {
  userId: UniqueEntityID
  tokenHash: string
  expiresAt: Date
  createdAt: Date
}

export class RefreshToken extends Entity<RefreshTokenProps> {
  static create(props: Optional<RefreshTokenProps, 'createdAt'>, id?: UniqueEntityID): RefreshToken {
    return new RefreshToken({ ...props, createdAt: props.createdAt ?? new Date() }, id)
  }

  get userId(): UniqueEntityID {
    return this.props.userId
  }

  get tokenHash(): string {
    return this.props.tokenHash
  }

  get expiresAt(): Date {
    return this.props.expiresAt
  }

  get createdAt(): Date {
    return this.props.createdAt
  }

  isExpiredAt(instant: Date): boolean {
    return instant.getTime() >= this.props.expiresAt.getTime()
  }
}
