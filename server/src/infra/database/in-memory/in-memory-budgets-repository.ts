import { BudgetsRepository } from '@domain/budget/application/repositories/budgets-repository'
import { Budget } from '@domain/budget/enterprise/entities/budget'

export class InMemoryBudgetsRepository extends BudgetsRepository {
  readonly items: Budget[] = []

  create(budget: Budget): Promise<void> {
    this.items.push(budget)

    return Promise.resolve()
  }

  save(budget: Budget): Promise<void> {
    const index = this.items.findIndex(item => item.equals(budget))

    this.items[index] = budget

    return Promise.resolve()
  }

  delete(budget: Budget): Promise<void> {
    const index = this.items.findIndex(item => item.equals(budget))

    this.items.splice(index, 1)

    return Promise.resolve()
  }

  findById(id: string): Promise<Budget | null> {
    return Promise.resolve(this.items.find(budget => budget.id.toString() === id) ?? null)
  }

  findByIdForUpdate(id: string): Promise<Budget | null> {
    return this.findById(id)
  }

  findByCategoryId(categoryId: string): Promise<Budget | null> {
    return Promise.resolve(this.items.find(budget => budget.categoryId.toString() === categoryId) ?? null)
  }

  findManyByOwnerId(ownerId: string): Promise<Budget[]> {
    const ownedBudgets = this.items.filter(budget => budget.isOwnedBy(ownerId))

    return Promise.resolve(ownedBudgets.sort(compareByCreationThenId))
  }
}

function compareByCreationThenId(a: Budget, b: Budget): number {
  const byCreation = a.createdAt.getTime() - b.createdAt.getTime()

  if (byCreation !== 0) {
    return byCreation
  }

  return a.id.toString() < b.id.toString() ? -1 : 1
}
