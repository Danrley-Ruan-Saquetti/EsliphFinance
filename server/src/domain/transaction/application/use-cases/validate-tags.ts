import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'

export interface ValidateTagsRequest {
  ownerId: string
  tagIds: string[]
}

export async function validateTags(tagsRepository: TagsRepository, { ownerId, tagIds }: ValidateTagsRequest): Promise<ResourceNotFoundError | null> {
  const requestedIds = new Set(tagIds)

  if (requestedIds.size === 0) {
    return null
  }

  const tags = await tagsRepository.findManyByIds([...requestedIds])
  const ownedCount = tags.filter(tag => tag.isOwnedBy(ownerId)).length

  return ownedCount === requestedIds.size ? null : new ResourceNotFoundError('Tag não encontrada')
}
