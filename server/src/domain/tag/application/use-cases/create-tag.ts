import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { UseCase } from '@core/use-case'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { TagNameAlreadyInUseError } from '@domain/tag/application/use-cases/errors/tag-name-already-in-use-error'
import { Tag } from '@domain/tag/enterprise/entities/tag'

export interface CreateTagRequest {
  ownerId: string
  name: string
}

export type CreateTagResponse = Either<TagNameAlreadyInUseError, { tag: Tag }>

export class CreateTagUseCase implements UseCase<CreateTagRequest, CreateTagResponse> {
  constructor(private readonly tagsRepository: TagsRepository) {}

  async execute({ ownerId, name }: CreateTagRequest): Promise<CreateTagResponse> {
    const tag = Tag.create({ ownerId: new UniqueEntityID(ownerId), name })
    const tagWithSameName = await this.tagsRepository.findByOwnerIdAndName(ownerId, name)

    if (tagWithSameName) {
      return left(new TagNameAlreadyInUseError())
    }

    await this.tagsRepository.create(tag)

    return right({ tag })
  }
}
