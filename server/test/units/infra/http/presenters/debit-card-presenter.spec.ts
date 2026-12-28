import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { DebitCardPresenter } from '@infra/http/presenters/debit-card-presenter'
import { makeDebitCard } from '@tests/factories/make-debit-card'

describe('DebitCardPresenter', () => {
  it('deve expor o cartão de débito com a conta vinculada e sem o dono', () => {
    const debitCard = makeDebitCard(
      {
        ownerId: new UniqueEntityID('owner-a'),
        accountId: new UniqueEntityID('account-1'),
        name: 'Débito Nubank',
        createdAt: new Date('2026-12-01T12:00:00Z'),
      },
      new UniqueEntityID('card-1'),
    )

    const body = DebitCardPresenter.toHTTP(debitCard)

    expect(body).toEqual({ id: 'card-1', accountId: 'account-1', name: 'Débito Nubank', archivedAt: null, createdAt: '2026-12-01T12:00:00.000Z' })
  })

  it('deve expor o instante do arquivamento do cartão arquivado (RN-0104)', () => {
    const debitCard = makeDebitCard({ archivedAt: new Date('2026-12-28T12:00:00Z') })

    const body = DebitCardPresenter.toHTTP(debitCard)

    expect(body.archivedAt).toBe('2026-12-28T12:00:00.000Z')
  })
})
