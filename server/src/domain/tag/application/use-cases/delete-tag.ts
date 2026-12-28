import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'

export interface DeleteTagRequest {
  tagId: string
  ownerId: string
}

export type DeleteTagResponse = Either<ResourceNotFoundError, null>

export class DeleteTagUseCase implements UseCase<DeleteTagRequest, DeleteTagResponse> {
  constructor(
    private readonly tagsRepository: TagsRepository,
    private readonly transactionsRepository: TransactionsRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly recurrencesRepository: RecurrencesRepository,
  ) {}

  async execute({ tagId, ownerId }: DeleteTagRequest): Promise<DeleteTagResponse> {
    const tag = await this.tagsRepository.findById(tagId)

    if (!tag || !tag.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Tag não encontrada'))
    }

    return this.unitOfWork.run(async () => {
      await this.transactionsRepository.removeTagFromAll(tagId)
      await this.recurrencesRepository.removeTagFromAll(tagId)
      await this.tagsRepository.delete(tag)

      return right(null)
    })
  }
}
