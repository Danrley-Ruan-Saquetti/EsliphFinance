import { Money } from '@core/value-objects/money'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'

export interface AccountFieldsByGroupType {
  initialBalance?: Money
  limit?: Money
  closingDay?: number
  dueDay?: number
}

export function findFieldIncompatibleWithGroupType(groupType: AccountGroupType, fields: AccountFieldsByGroupType): IncompatibleAccountGroupTypeError | null {
  if (groupType === AccountGroupType.CreditCard) {
    return fields.initialBalance === undefined ? null : new IncompatibleAccountGroupTypeError('A conta de cartão de crédito não possui saldo inicial')
  }

  const hasCreditCardField = fields.limit !== undefined || fields.closingDay !== undefined || fields.dueDay !== undefined

  // Recusar em vez de ignorar é provisório até a DA-0006 ser decidida.
  return hasCreditCardField ? new IncompatibleAccountGroupTypeError('A conta de grupo "Padrão" não possui limite, dia de fechamento nem dia de vencimento') : null
}
