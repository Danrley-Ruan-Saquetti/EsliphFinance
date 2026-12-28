import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { Account } from '@domain/account/enterprise/entities/account'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'

export type FindPayerAccountResult = Either<ResourceNotFoundError | IncompatibleAccountGroupTypeError, Account>

export async function findPayerAccount(accountsRepository: AccountsRepository, accountId: string, ownerId: string): Promise<FindPayerAccountResult> {
  const account = await accountsRepository.findById(accountId)

  if (!account || !account.isOwnedBy(ownerId)) {
    return left(new ResourceNotFoundError('Conta não encontrada'))
  }

  if (account.groupType !== AccountGroupType.Default) {
    return left(new IncompatibleAccountGroupTypeError('A fatura só pode ser paga por uma conta de grupo "Padrão"'))
  }

  return right(account)
}
