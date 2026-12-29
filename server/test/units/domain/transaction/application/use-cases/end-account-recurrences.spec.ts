import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { RiskyActionNotConfirmedError } from '@core/errors/risky-action-not-confirmed-error'
import { LocalDate } from '@core/value-objects/local-date'
import { TimeZone } from '@core/value-objects/time-zone'
import { EndAccountRecurrencesUseCase } from '@domain/transaction/application/use-cases/end-account-recurrences'
import { TransactionProps } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { Installment } from '@domain/transaction/enterprise/value-objects/installment'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryRecurrencesRepository } from '@infra/database/in-memory/in-memory-recurrences-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeTransaction } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'
import { RecordingUnitOfWork } from '@tests/fakes/recording-unit-of-work'

const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('account-1')
const otherAccountId = new UniqueEntityID('account-2')
const CONFIRMED_REQUEST = { accountId: 'account-1', ownerId: 'owner-a', confirmed: true }
const TODAY = '2026-12-17'

let recurrencesRepository: InMemoryRecurrencesRepository
let transactionsRepository: InMemoryTransactionsRepository
let accountsRepository: InMemoryAccountsRepository
let usersRepository: InMemoryUsersRepository
let clock: FakeClock
let unitOfWork: RecordingUnitOfWork
let sut: EndAccountRecurrencesUseCase

async function createInstallment(id: string, date: string, override: Partial<TransactionProps> = {}): Promise<void> {
  const installment = Installment.create({ recurrenceId: 'purchase-1', number: 1, total: 12 })
  const planned = { ownerId, accountId, installment, status: TransactionStatus.Planned, date: LocalDate.parse(date) }

  await transactionsRepository.create(makeTransaction({ ...planned, ...override }, new UniqueEntityID(id)))
}

function endDates(): (string | undefined)[] {
  return recurrencesRepository.items.map(({ series }) => series?.endDate?.toString())
}

function remainingIds(): string[] {
  return transactionsRepository.items.map(({ id }) => id.toString())
}

describe('Encerrar as repetições da conta', () => {
  beforeEach(async () => {
    recurrencesRepository = new InMemoryRecurrencesRepository()
    transactionsRepository = new InMemoryTransactionsRepository()
    accountsRepository = new InMemoryAccountsRepository()
    usersRepository = new InMemoryUsersRepository()
    clock = new FakeClock(new Date('2026-12-17T15:00:00Z'))
    unitOfWork = new RecordingUnitOfWork()
    sut = new EndAccountRecurrencesUseCase(recurrencesRepository, transactionsRepository, accountsRepository, usersRepository, clock, unitOfWork)

    await usersRepository.create(makeUser({}, ownerId))
    await accountsRepository.create(makeAccount({ ownerId }, accountId))
  })

  it('deve encerrar numa só operação todas as repetições da conta, dos dois tipos (RN-0110, RNF-0008)', async () => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId }))
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, endDate: LocalDate.parse('2027-06-10') }))
    await createInstallment('installment-1', '2027-01-10')
    await createInstallment('installment-2', '2027-02-10')

    const result = await sut.execute(CONFIRMED_REQUEST)

    expect(result.isRight()).toBe(true)
    expect(endDates()).toEqual([TODAY, TODAY])
    expect(remainingIds()).toEqual([])

    expect(unitOfWork.runs).toBe(1)
  })

  it('deve manter a data final da repetição que já terminou, sem reabri-la (RN-0111)', async () => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId, startDate: LocalDate.parse('2026-01-10'), endDate: LocalDate.parse('2026-06-10') }))

    await sut.execute(CONFIRMED_REQUEST)

    expect(endDates()).toEqual(['2026-06-10'])
  })

  it('deve encerrar a transferência repetida em que a conta é o destino (RN-0044, RN-0110)', async () => {
    await recurrencesRepository.create(
      makeStandardRecurrence({ ownerId, type: TransactionType.Transfer, categoryId: null, accountId: otherAccountId, destinationAccountId: accountId }),
    )
    await createInstallment('transfer-1', '2027-01-10', {
      type: TransactionType.Transfer,
      categoryId: null,
      accountId: otherAccountId,
      destinationAccountId: accountId,
    })

    await sut.execute(CONFIRMED_REQUEST)

    expect(endDates()).toEqual([TODAY])
    expect(remainingIds()).toEqual([])
  })

  it('deve manter as repetições e as parcelas de outra conta (RN-0110)', async () => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId: otherAccountId }))
    await createInstallment('other-account', '2027-01-10', { accountId: otherAccountId })

    await sut.execute(CONFIRMED_REQUEST)

    expect(endDates()).toEqual([undefined])
    expect(remainingIds()).toEqual(['other-account'])
  })

  it('deve excluir só as parcelas "Previstas" posteriores à data atual (RN-0112)', async () => {
    await createInstallment('settled', '2026-10-17', { status: TransactionStatus.Settled })
    await createInstallment('planned-past', '2026-11-17')
    await createInstallment('planned-today', '2026-12-17')
    await createInstallment('planned-tomorrow', '2026-12-18')

    await sut.execute(CONFIRMED_REQUEST)

    expect(remainingIds()).toEqual(['settled', 'planned-past', 'planned-today'])
  })

  it('deve manter a transação futura que não é parcela, avulsa ou marcada com a repetição "Padrão" (RN-0112, DA-0032)', async () => {
    await createInstallment('single', '2027-01-10', { installment: null })
    await createInstallment('marked', '2027-01-10', { installment: null, recurrenceId: new UniqueEntityID('series-1') })

    await sut.execute(CONFIRMED_REQUEST)

    expect(remainingIds()).toEqual(['single', 'marked'])
  })

  it('deve excluir as parcelas futuras da conta de cartão (RN-0112)', async () => {
    const creditCardId = new UniqueEntityID('credit-card')

    await accountsRepository.create(makeCreditCardAccount({ ownerId }, creditCardId))
    await createInstallment('card-installment', '2027-01-10', { accountId: creditCardId })

    const result = await sut.execute({ ...CONFIRMED_REQUEST, accountId: 'credit-card' })

    expect(result.isRight()).toBe(true)
    expect(remainingIds()).toEqual([])
  })

  it.each([
    ['America/Sao_Paulo', '2026-12-17', ['planned-17']],
    ['UTC', '2026-12-18', ['planned-17', 'planned-18']],
  ])('deve usar a data atual do fuso %s do usuário perto da meia-noite (RN-0111, RN-0112, RN-0129)', async (timeZone, endDate, expectedIds) => {
    const travelerId = new UniqueEntityID('traveler')
    const travelerAccountId = new UniqueEntityID('traveler-account')

    await usersRepository.create(makeUser({ email: 'bia@example.com', timeZone: TimeZone.create(timeZone) }, travelerId))
    await accountsRepository.create(makeAccount({ ownerId: travelerId }, travelerAccountId))
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId: travelerId, accountId: travelerAccountId }))
    await createInstallment('planned-17', '2026-12-17', { ownerId: travelerId, accountId: travelerAccountId })
    await createInstallment('planned-18', '2026-12-18', { ownerId: travelerId, accountId: travelerAccountId })
    clock.setNow(new Date('2026-12-18T01:00:00Z'))

    await sut.execute({ accountId: 'traveler-account', ownerId: 'traveler', confirmed: true })

    expect(endDates()).toEqual([endDate])
    expect(remainingIds()).toEqual(expectedIds)
  })

  it('deve aceitar a conta sem repetições (RN-0110)', async () => {
    const result = await sut.execute(CONFIRMED_REQUEST)

    expect(result.isRight()).toBe(true)
  })

  it('deve manter a primeira data final quando a operação é repetida outro dia (RN-0111)', async () => {
    await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId }))
    await sut.execute(CONFIRMED_REQUEST)
    clock.setNow(new Date('2026-12-20T15:00:00Z'))

    await sut.execute(CONFIRMED_REQUEST)

    expect(endDates()).toEqual([TODAY])
  })

  describe('quando a operação é recusada', () => {
    beforeEach(async () => {
      await recurrencesRepository.create(makeStandardRecurrence({ ownerId, accountId }))
      await createInstallment('installment-1', '2027-01-10')
    })

    function expectNothingChanged(): void {
      expect(endDates()).toEqual([undefined])
      expect(remainingIds()).toEqual(['installment-1'])
    }

    it('deve responder RiskyActionNotConfirmedError sem a confirmação, sem alterar nada (RN-0113, RN-0114)', async () => {
      const result = await sut.execute({ ...CONFIRMED_REQUEST, confirmed: false })

      expect(result.isLeft()).toBe(true)
      expect(result.value).toBeInstanceOf(RiskyActionNotConfirmedError)

      expectNothingChanged()
    })

    it('deve responder como inexistente a conta de outro usuário, sem alterar nada (RN-0010, RN-0011)', async () => {
      await usersRepository.create(makeUser({ email: 'bia@example.com' }, new UniqueEntityID('owner-b')))

      const result = await sut.execute({ ...CONFIRMED_REQUEST, ownerId: 'owner-b' })

      expect(result.isLeft()).toBe(true)
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)

      expectNothingChanged()
    })

    it('deve responder ResourceNotFoundError quando a conta não existe', async () => {
      const result = await sut.execute({ ...CONFIRMED_REQUEST, accountId: 'missing-account' })

      expect(result.isLeft()).toBe(true)
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    })

    it('deve responder ResourceNotFoundError quando o usuário não existe, sem alterar nada', async () => {
      const result = await sut.execute({ ...CONFIRMED_REQUEST, ownerId: 'missing-user' })

      expect(result.isLeft()).toBe(true)
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)

      expectNothingChanged()
    })
  })
})
