import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { Account } from '@domain/account/enterprise/entities/account'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'
import { TransferSameAccountError } from '@domain/transaction/application/use-cases/errors/transfer-same-account-error'

export type ValidateTransferAccountsError = ResourceNotFoundError | TransferSameAccountError | IncompatibleAccountGroupTypeError

export interface ValidateTransferAccountsRequest {
  ownerId: string
  accountId: string
  destinationAccountId: string
}

export async function validateTransferAccounts(
  accountsRepository: AccountsRepository,
  { ownerId, accountId, destinationAccountId }: ValidateTransferAccountsRequest,
): Promise<ValidateTransferAccountsError | null> {
  const origin = await findOwnedAccount(accountsRepository, ownerId, accountId)
  const destination = await findOwnedAccount(accountsRepository, ownerId, destinationAccountId)

  if (!origin || !destination) {
    return new ResourceNotFoundError('Conta não encontrada')
  }

  if (origin.equals(destination)) {
    return new TransferSameAccountError()
  }
  if (origin.groupType !== AccountGroupType.Default || destination.groupType !== AccountGroupType.Default) {
    return new IncompatibleAccountGroupTypeError('A transferência só pode envolver contas de grupo "Padrão"')
  }

  return null
}

async function findOwnedAccount(accountsRepository: AccountsRepository, ownerId: string, accountId: string): Promise<Account | null> {
  const account = await accountsRepository.findById(accountId)

  return account?.isOwnedBy(ownerId) ? account : null
}
