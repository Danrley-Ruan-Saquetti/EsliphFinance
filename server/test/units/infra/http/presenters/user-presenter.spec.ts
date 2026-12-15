import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { TimeZone } from '@core/value-objects/time-zone'
import { UserPresenter } from '@infra/http/presenters/user-presenter'
import { makeUser } from '@tests/factories/make-user'

describe('UserPresenter', () => {
  it('deve expor o usuário sem a senha nem o hash (RNF-0006)', () => {
    const user = makeUser(
      { name: 'Ana', email: 'ana@example.com', timeZone: TimeZone.create('UTC'), createdAt: new Date('2026-12-01T12:00:00Z') },
      new UniqueEntityID('user-1'),
    )

    const body = UserPresenter.toHTTP(user)

    expect(body).toEqual({
      id: 'user-1',
      name: 'Ana',
      email: 'ana@example.com',
      timeZone: 'UTC',
      createPastTransactionsAsPlanned: false,
      createdAt: '2026-12-01T12:00:00.000Z',
    })
  })
})
