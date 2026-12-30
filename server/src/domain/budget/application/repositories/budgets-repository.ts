import { Budget } from '@domain/budget/enterprise/entities/budget'

export abstract class BudgetsRepository {
  abstract create(budget: Budget): Promise<void>
  abstract save(budget: Budget): Promise<void>
  abstract delete(budget: Budget): Promise<void>
  abstract findById(id: string): Promise<Budget | null>
  abstract findByIdForUpdate(id: string): Promise<Budget | null>
  abstract findByCategoryId(categoryId: string): Promise<Budget | null>
  abstract findManyByOwnerId(ownerId: string): Promise<Budget[]>
}
