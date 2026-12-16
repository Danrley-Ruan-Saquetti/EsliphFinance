import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { Tag } from '@domain/tag/enterprise/entities/tag'

export interface GetTagRequest {
  tagId: string
  ownerId: string
}

export type GetTagResponse = Either<ResourceNotFoundError, { tag: Tag }>

export class GetTagUseCase implements UseCase<GetTagRequest, GetTagResponse> {
  constructor(private readonly tagsRepository: TagsRepository) {}

  async execute({ tagId, ownerId }: GetTagRequest): Promise<GetTagResponse> {
    const tag = await this.tagsRepository.findById(tagId)

    if (!tag || !tag.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Tag não encontrada'))
    }

    return right({ tag })
  }
}
