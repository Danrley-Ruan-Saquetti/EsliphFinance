import { beforeEach, describe, expect, it, vi } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { lockRecurrenceSeries } from '@domain/transaction/application/use-cases/lock-recurrence-series'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { makeAccount } from '@tests/factories/make-account'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'

const ownerId = new UniqueEntityID('owner-a')

let recurrencesRepository: InMemoryRecurrencesRepository
let accountsRepository: InMemoryAccountsRepository

describe('lockRecurrenceSeries', () => {
  beforeEach(async () => {
    recurrencesRepository = new InMemoryRecurrencesRepository()
    accountsRepository = new InMemoryAccountsRepository()

    const recurrence = makeStandardRecurrence({ ownerId, accountId: new UniqueEntityID('account-2') }, new UniqueEntityID('recurrence-1'))
    const next = recurrence.splitAt(LocalDate.parse('2027-02-10'))

    await recurrencesRepository.create(recurrence)
    await recurrencesRepository.create(next)
    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('account-1')))
    await accountsRepository.create(makeAccount({ ownerId }, new UniqueEntityID('account-2')))
    await accountsRepository.create(makeAccount({}, new UniqueEntityID('other-account')))
  })

  it('deve devolver todos os trechos da série a partir de qualquer um deles (RN-0066)', async () => {
    const [, next] = recurrencesRepository.items

    const segments = await lockRecurrenceSeries(
      { recurrencesRepository, accountsRepository },
      { recurrenceId: next.id.toString(), ownerId: 'owner-a', newAccountIds: [] },
    )

    expect(segments).toEqual(recurrencesRepository.items)
  })

  it('deve travar em ordem as contas da série e as novas do usuário, sem travar a de outro usuário (RN-0010)', async () => {
    const lock = vi.spyOn(accountsRepository, 'findByIdForNoKeyUpdate')

    await lockRecurrenceSeries(
      { recurrencesRepository, accountsRepository },
      { recurrenceId: 'recurrence-1', ownerId: 'owner-a', newAccountIds: ['other-account', 'account-1'] },
    )

    expect(lock.mock.calls).toEqual([['account-1'], ['account-2']])
  })

  it('deve devolver a lista vazia para a repetição inexistente ou de outro usuário (RN-0010, RN-0011)', async () => {
    const repositories = { recurrencesRepository, accountsRepository }

    expect(await lockRecurrenceSeries(repositories, { recurrenceId: 'recurrence-9', ownerId: 'owner-a', newAccountIds: [] })).toEqual([])
    expect(await lockRecurrenceSeries(repositories, { recurrenceId: 'recurrence-1', ownerId: 'owner-b', newAccountIds: [] })).toEqual([])
  })
})
