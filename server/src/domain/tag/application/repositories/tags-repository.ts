import { Tag } from '@domain/tag/enterprise/entities/tag'

export abstract class TagsRepository {
  abstract create(tag: Tag): Promise<void>
  abstract save(tag: Tag): Promise<void>
  abstract delete(tag: Tag): Promise<void>
  abstract findById(id: string): Promise<Tag | null>
  abstract findManyByIds(ids: string[]): Promise<Tag[]>
  abstract findByOwnerIdAndName(ownerId: string, name: string): Promise<Tag | null>
  abstract findManyByOwnerId(ownerId: string): Promise<Tag[]>
}
