import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'
import { AccountGroupPresenter } from '@infra/http/presenters/account-group-presenter'
import { makeAccountGroup } from '@tests/factories/make-account-group'

describe('AccountGroupPresenter', () => {
  it('deve expor o grupo sem o dono', () => {
    const accountGroup = makeAccountGroup(
      { name: 'Cartões', type: AccountGroupType.CreditCard, createdAt: new Date('2026-12-01T12:00:00Z') },
      new UniqueEntityID('group-1'),
    )

    const body = AccountGroupPresenter.toHTTP(accountGroup)

    expect(body).toEqual({ id: 'group-1', name: 'Cartões', type: 'credit_card', createdAt: '2026-12-01T12:00:00.000Z' })
  })
})
