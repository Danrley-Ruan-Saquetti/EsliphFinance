import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { TagNameAlreadyInUseError } from '@domain/tag/application/use-cases/errors/tag-name-already-in-use-error'
import { Tag } from '@domain/tag/enterprise/entities/tag'

export interface EditTagRequest {
  tagId: string
  ownerId: string
  name: string
}

export type EditTagResponse = Either<ResourceNotFoundError | TagNameAlreadyInUseError, { tag: Tag }>

export class EditTagUseCase implements UseCase<EditTagRequest, EditTagResponse> {
  constructor(private readonly tagsRepository: TagsRepository) {}

  async execute({ tagId, ownerId, name }: EditTagRequest): Promise<EditTagResponse> {
    const tag = await this.tagsRepository.findById(tagId)

    if (!tag || !tag.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Tag não encontrada'))
    }

    const tagWithSameName = await this.tagsRepository.findByOwnerIdAndName(ownerId, name)

    if (tagWithSameName && !tagWithSameName.equals(tag)) {
      return left(new TagNameAlreadyInUseError())
    }

    tag.rename(name)

    await this.tagsRepository.save(tag)

    return right({ tag })
  }
}
