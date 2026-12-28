import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { DebitCardsRepository } from '@domain/account/application/repositories/debit-cards-repository'
import { ArchivedDebitCardError } from '@domain/account/application/use-cases/errors/archived-debit-card-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { Account } from '@domain/account/enterprise/entities/account'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'
import { IncompatibleDebitCardError } from '@domain/transaction/application/use-cases/errors/incompatible-debit-card-error'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'

export type ValidateDebitCardError = ResourceNotFoundError | IncompatibleDebitCardError | IncompatibleAccountGroupTypeError | ArchivedDebitCardError

export interface ValidateDebitCardRequest {
  ownerId: string
  debitCardId: string
  type: TransactionType
  account: Account
  rejectArchived: boolean
}

export async function validateDebitCard(
  debitCardsRepository: DebitCardsRepository,
  { ownerId, debitCardId, type, account, rejectArchived }: ValidateDebitCardRequest,
): Promise<ValidateDebitCardError | null> {
  if (type !== TransactionType.Expense) {
    return new IncompatibleDebitCardError('O cartão de débito só pode ser usado em uma despesa')
  }

  const debitCard = await debitCardsRepository.findById(debitCardId)

  if (!debitCard || !debitCard.isOwnedBy(ownerId)) {
    return new ResourceNotFoundError('Cartão de débito não encontrado')
  }

  if (rejectArchived && debitCard.isArchived()) {
    return new ArchivedDebitCardError()
  }
  if (account.groupType !== AccountGroupType.Default) {
    return new IncompatibleAccountGroupTypeError('O cartão de débito só pode ser usado em uma conta de grupo "Padrão"')
  }
  if (!debitCard.accountId.equals(account.id)) {
    return new IncompatibleDebitCardError('O cartão de débito deve estar vinculado à conta da transação')
  }

  return null
}
