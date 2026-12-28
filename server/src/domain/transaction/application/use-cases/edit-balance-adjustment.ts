import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { BalanceAdjustmentsRepository } from '@domain/transaction/application/repositories/balance-adjustments-repository'
import { BalanceAdjustment } from '@domain/transaction/enterprise/entities/balance-adjustment'

export interface EditBalanceAdjustmentRequest {
  balanceAdjustmentId: string
  ownerId: string
  amount?: Money
  date?: LocalDate
}

export type EditBalanceAdjustmentResponse = Either<ResourceNotFoundError, { balanceAdjustment: BalanceAdjustment }>

export class EditBalanceAdjustmentUseCase implements UseCase<EditBalanceAdjustmentRequest, EditBalanceAdjustmentResponse> {
  constructor(private readonly balanceAdjustmentsRepository: BalanceAdjustmentsRepository) {}

  async execute({ balanceAdjustmentId, ownerId, amount, date }: EditBalanceAdjustmentRequest): Promise<EditBalanceAdjustmentResponse> {
    const balanceAdjustment = await this.balanceAdjustmentsRepository.findById(balanceAdjustmentId)

    if (!balanceAdjustment || !balanceAdjustment.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Ajuste de saldo não encontrado'))
    }

    if (amount !== undefined) {
      balanceAdjustment.changeAmount(amount)
    }

    if (date !== undefined) {
      balanceAdjustment.changeDate(date)
    }

    await this.balanceAdjustmentsRepository.save(balanceAdjustment)

    return right({ balanceAdjustment })
  }
}
