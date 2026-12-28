import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { BalanceAdjustment } from '@domain/transaction/enterprise/entities/balance-adjustment'

const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('account-1')
const date = LocalDate.parse('2026-12-12')
const CREATED_AT = new Date('2026-12-12T12:00:00Z')

describe('BalanceAdjustment', () => {
  it('deve criar o ajuste com a data, a conta e o valor da diferença (RN-0133)', () => {
    const balanceAdjustment = BalanceAdjustment.create({ ownerId, accountId, amount: Money.fromCents(2500), date, createdAt: CREATED_AT })

    expect(balanceAdjustment.ownerId).toBe(ownerId)
    expect(balanceAdjustment.accountId).toBe(accountId)
    expect(balanceAdjustment.amount.amountInCents).toBe(2500)
    expect(balanceAdjustment.date.toString()).toBe('2026-12-12')
    expect(balanceAdjustment.createdAt).toBe(CREATED_AT)
  })

  it('deve aceitar o valor negativo, quando o saldo real é menor que o calculado (RN-0132)', () => {
    const balanceAdjustment = BalanceAdjustment.create({ ownerId, accountId, amount: Money.fromCents(-2500), date })

    expect(balanceAdjustment.amount.amountInCents).toBe(-2500)
  })

  it('deve preencher o instante de criação quando ele não é informado', () => {
    const balanceAdjustment = BalanceAdjustment.create({ ownerId, accountId, amount: Money.fromCents(1), date })

    expect(balanceAdjustment.createdAt).toBeInstanceOf(Date)
  })

  it('deve reconhecer só o próprio dono (RN-0010)', () => {
    const balanceAdjustment = BalanceAdjustment.create({ ownerId, accountId, amount: Money.fromCents(1), date })

    expect(balanceAdjustment.isOwnedBy('owner-a')).toBe(true)
    expect(balanceAdjustment.isOwnedBy('owner-b')).toBe(false)
  })

  it('deve alterar o valor e a data (RN-0194)', () => {
    const balanceAdjustment = BalanceAdjustment.create({ ownerId, accountId, amount: Money.fromCents(1), date })

    balanceAdjustment.changeAmount(Money.fromCents(-300))
    balanceAdjustment.changeDate(LocalDate.parse('2026-12-01'))

    expect(balanceAdjustment.amount.amountInCents).toBe(-300)
    expect(balanceAdjustment.date.toString()).toBe('2026-12-01')
  })
})
