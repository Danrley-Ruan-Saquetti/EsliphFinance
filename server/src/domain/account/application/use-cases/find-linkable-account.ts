import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { Account } from '@domain/account/enterprise/entities/account'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'

export type FindLinkableAccountResult = Either<ResourceNotFoundError | IncompatibleAccountGroupTypeError, Account>

export async function findLinkableAccount(accountsRepository: AccountsRepository, accountId: string, ownerId: string): Promise<FindLinkableAccountResult> {
  const account = await accountsRepository.findById(accountId)

  if (!account || !account.isOwnedBy(ownerId)) {
    return left(new ResourceNotFoundError('Conta não encontrada'))
  }

  if (account.groupType !== AccountGroupType.Default) {
    return left(new IncompatibleAccountGroupTypeError('O cartão de débito só pode ser vinculado a uma conta de grupo "Padrão"'))
  }

  return right(account)
}
