import { Money } from '@core/value-objects/money'
import { Refund } from '@domain/transaction/enterprise/entities/refund'

export abstract class RefundsRepository {
  abstract create(refund: Refund): Promise<void>
  abstract deleteManyByTransactionId(transactionId: string): Promise<void>
  abstract sumAmountsByTransactionId(transactionId: string): Promise<Money>
  abstract sumAmountsByAccountId(accountId: string): Promise<Money>
}
