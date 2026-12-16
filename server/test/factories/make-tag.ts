import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Tag, TagProps } from '@domain/tag/enterprise/entities/tag'

export function makeTag(override: Partial<TagProps> = {}, id?: UniqueEntityID): Tag {
  return Tag.create({ ownerId: new UniqueEntityID(), name: 'Viagem', ...override }, id)
}
