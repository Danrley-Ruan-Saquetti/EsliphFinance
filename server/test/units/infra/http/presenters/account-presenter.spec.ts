import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { Money } from '@core/value-objects/money'
import { AccountPresenter } from '@infra/http/presenters/account-presenter'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'

const CREATED_AT = new Date('2026-12-01T12:00:00Z')

describe('AccountPresenter', () => {
  it('deve expor a conta "Padrão" com o saldo inicial, sem o dono e sem dados de cartão (RNF-0004)', () => {
    const account = makeAccount(
      { groupId: new UniqueEntityID('group-1'), name: 'Nubank', icon: 'bank', color: '#8a05be', initialBalance: Money.fromCents(123456), createdAt: CREATED_AT },
      new UniqueEntityID('account-1'),
    )

    const body = AccountPresenter.toHTTP(account)

    expect(body).toEqual({
      id: 'account-1',
      groupId: 'group-1',
      name: 'Nubank',
      icon: 'bank',
      color: '#8a05be',
      initialBalance: { amountInCents: 123456, formatted: '1234.56' },
      creditCard: null,
      archivedAt: null,
      createdAt: '2026-12-01T12:00:00.000Z',
    })
  })

  it('deve expor a conta de cartão sem saldo (RN-0022)', () => {
    const account = makeCreditCardAccount({ createdAt: CREATED_AT })

    const body = AccountPresenter.toHTTP(account)

    expect(body.initialBalance).toBeNull()
    expect(body.creditCard).toEqual({ limit: { amountInCents: 500000, formatted: '5000.00' }, closingDay: 3, dueDay: 10 })
  })

  it('deve expor o instante do arquivamento da conta arquivada (RN-0025)', () => {
    const account = makeAccount({ archivedAt: new Date('2026-12-28T12:00:00Z') })

    const body = AccountPresenter.toHTTP(account)

    expect(body.archivedAt).toBe('2026-12-28T12:00:00.000Z')
  })
})
