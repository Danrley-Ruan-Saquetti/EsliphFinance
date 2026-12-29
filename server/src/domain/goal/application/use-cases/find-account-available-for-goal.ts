import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { Account } from '@domain/account/enterprise/entities/account'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'
import { GoalsRepository } from '@domain/goal/application/repositories/goals-repository'
import { AccountAlreadyHasGoalError } from '@domain/goal/application/use-cases/errors/account-already-has-goal-error'

export type AccountUnavailableForGoalError = ResourceNotFoundError | IncompatibleAccountGroupTypeError | AccountAlreadyHasGoalError

export async function findAccountAvailableForGoal(
  accountsRepository: AccountsRepository,
  goalsRepository: GoalsRepository,
  accountId: string,
  ownerId: string,
): Promise<Either<AccountUnavailableForGoalError, Account>> {
  const account = await accountsRepository.findById(accountId)

  if (!account || !account.isOwnedBy(ownerId)) {
    return left(new ResourceNotFoundError('Conta não encontrada'))
  }

  if (account.groupType !== AccountGroupType.Default) {
    return left(new IncompatibleAccountGroupTypeError('A meta só pode ser vinculada a uma conta de grupo "Padrão"'))
  }

  const linkedGoal = await goalsRepository.findByAccountId(accountId)

  if (linkedGoal) {
    return left(new AccountAlreadyHasGoalError())
  }

  return right(account)
}
