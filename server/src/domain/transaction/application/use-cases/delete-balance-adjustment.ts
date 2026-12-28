import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { BalanceAdjustmentsRepository } from '@domain/transaction/application/repositories/balance-adjustments-repository'

export interface DeleteBalanceAdjustmentRequest {
  balanceAdjustmentId: string
  ownerId: string
}

export type DeleteBalanceAdjustmentResponse = Either<ResourceNotFoundError, null>

export class DeleteBalanceAdjustmentUseCase implements UseCase<DeleteBalanceAdjustmentRequest, DeleteBalanceAdjustmentResponse> {
  constructor(private readonly balanceAdjustmentsRepository: BalanceAdjustmentsRepository) {}

  async execute({ balanceAdjustmentId, ownerId }: DeleteBalanceAdjustmentRequest): Promise<DeleteBalanceAdjustmentResponse> {
    const balanceAdjustment = await this.balanceAdjustmentsRepository.findById(balanceAdjustmentId)

    if (!balanceAdjustment || !balanceAdjustment.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Ajuste de saldo não encontrado'))
    }

    await this.balanceAdjustmentsRepository.delete(balanceAdjustment)

    return right(null)
  }
}
