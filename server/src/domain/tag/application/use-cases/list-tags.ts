import { Either, right } from '@core/either'
import { UseCase } from '@core/use-case'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { Tag } from '@domain/tag/enterprise/entities/tag'

export interface ListTagsRequest {
  ownerId: string
}

export type ListTagsResponse = Either<never, { tags: Tag[] }>

export class ListTagsUseCase implements UseCase<ListTagsRequest, ListTagsResponse> {
  constructor(private readonly tagsRepository: TagsRepository) {}

  async execute({ ownerId }: ListTagsRequest): Promise<ListTagsResponse> {
    const tags = await this.tagsRepository.findManyByOwnerId(ownerId)

    return right({ tags })
  }
}
