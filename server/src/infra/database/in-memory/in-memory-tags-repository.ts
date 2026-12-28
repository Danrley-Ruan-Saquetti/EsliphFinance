import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { Tag } from '@domain/tag/enterprise/entities/tag'

export class InMemoryTagsRepository extends TagsRepository {
  readonly items: Tag[] = []

  create(tag: Tag): Promise<void> {
    this.items.push(tag)

    return Promise.resolve()
  }

  save(tag: Tag): Promise<void> {
    const index = this.items.findIndex(item => item.equals(tag))

    this.items[index] = tag

    return Promise.resolve()
  }

  delete(tag: Tag): Promise<void> {
    const index = this.items.findIndex(item => item.equals(tag))

    this.items.splice(index, 1)

    return Promise.resolve()
  }

  findById(id: string): Promise<Tag | null> {
    return Promise.resolve(this.items.find(tag => tag.id.toString() === id) ?? null)
  }

  findManyByIds(ids: string[]): Promise<Tag[]> {
    return Promise.resolve(this.items.filter(tag => ids.includes(tag.id.toString())))
  }

  findByOwnerIdAndName(ownerId: string, name: string): Promise<Tag | null> {
    return Promise.resolve(this.items.find(tag => tag.isOwnedBy(ownerId) && tag.hasName(name)) ?? null)
  }

  findManyByOwnerId(ownerId: string): Promise<Tag[]> {
    const tags = this.items.filter(tag => tag.isOwnedBy(ownerId))

    return Promise.resolve(tags.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || (a.id.toString() < b.id.toString() ? -1 : 1)))
  }
}
