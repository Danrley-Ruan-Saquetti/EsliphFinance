import { Goal } from '@domain/goal/enterprise/entities/goal'

export abstract class GoalsRepository {
  abstract create(goal: Goal): Promise<void>
  abstract save(goal: Goal): Promise<void>
  abstract delete(goal: Goal): Promise<void>
  abstract findById(id: string): Promise<Goal | null>
  abstract findByAccountId(accountId: string): Promise<Goal | null>
  abstract findManyByOwnerId(ownerId: string): Promise<Goal[]>
}
