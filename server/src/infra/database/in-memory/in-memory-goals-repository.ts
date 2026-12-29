import { GoalsRepository } from '@domain/goal/application/repositories/goals-repository'
import { Goal } from '@domain/goal/enterprise/entities/goal'

export class InMemoryGoalsRepository extends GoalsRepository {
  readonly items: Goal[] = []

  create(goal: Goal): Promise<void> {
    this.items.push(goal)

    return Promise.resolve()
  }

  save(goal: Goal): Promise<void> {
    const index = this.items.findIndex(item => item.equals(goal))

    this.items[index] = goal

    return Promise.resolve()
  }

  delete(goal: Goal): Promise<void> {
    const index = this.items.findIndex(item => item.equals(goal))

    this.items.splice(index, 1)

    return Promise.resolve()
  }

  findById(id: string): Promise<Goal | null> {
    return Promise.resolve(this.items.find(goal => goal.id.toString() === id) ?? null)
  }

  findByAccountId(accountId: string): Promise<Goal | null> {
    return Promise.resolve(this.items.find(goal => goal.accountId.toString() === accountId) ?? null)
  }

  findManyByOwnerId(ownerId: string): Promise<Goal[]> {
    const ownedGoals = this.items.filter(goal => goal.isOwnedBy(ownerId))

    return Promise.resolve(ownedGoals.sort(compareByCreationThenId))
  }
}

function compareByCreationThenId(a: Goal, b: Goal): number {
  const byCreation = a.createdAt.getTime() - b.createdAt.getTime()

  if (byCreation !== 0) {
    return byCreation
  }

  return a.id.toString() < b.id.toString() ? -1 : 1
}
