import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'

export interface DeleteTagRequest {
  tagId: string
  ownerId: string
}

export type DeleteTagResponse = Either<ResourceNotFoundError, null>

export class DeleteTagUseCase implements UseCase<DeleteTagRequest, DeleteTagResponse> {
  constructor(private readonly tagsRepository: TagsRepository) {}

  async execute({ tagId, ownerId }: DeleteTagRequest): Promise<DeleteTagResponse> {
    const tag = await this.tagsRepository.findById(tagId)

    if (!tag || !tag.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Tag não encontrada'))
    }

    await this.tagsRepository.delete(tag)

    return right(null)
  }
}
