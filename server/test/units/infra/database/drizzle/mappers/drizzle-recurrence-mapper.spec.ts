import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { DrizzleRecurrenceMapper, RecurrenceRecord } from '@infra/database/drizzle/mappers/drizzle-recurrence-mapper'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'

const CREATED_AT = new Date('2026-12-01T12:00:00Z')

const EMPTY_SERIES = {
  originId: null,
  effectiveFrom: null,
  frequency: null,
  startDate: null,
  endDate: null,
  accountId: null,
  destinationAccountId: null,
  categoryId: null,
  debitCardId: null,
  transactionType: null,
  amount: null,
  description: null,
}

describe('DrizzleRecurrenceMapper', () => {
  it('deve converter em registro a repetição do tipo "Parcelas" (RN-0060, RN-0064)', () => {
    const recurrence = Recurrence.create(
      { ownerId: new UniqueEntityID('owner-a'), type: RecurrenceType.Installments, installmentCount: 3, createdAt: CREATED_AT },
      new UniqueEntityID('recurrence-1'),
    )

    const record = DrizzleRecurrenceMapper.toPersistence(recurrence)

    expect(record).toEqual({ id: 'recurrence-1', ownerId: 'owner-a', originId: null, type: 'installments', installmentCount: 3, createdAt: CREATED_AT })
    expect(DrizzleRecurrenceMapper.toTagsPersistence(recurrence)).toEqual([])
    expect(DrizzleRecurrenceMapper.toSavedDatesPersistence(recurrence)).toEqual([])
  })

  it('deve converter o registro da repetição do tipo "Parcelas", sem a série (RN-0060)', () => {
    const recurrence = DrizzleRecurrenceMapper.toDomain({ ...EMPTY_SERIES, id: 'recurrence-1', ownerId: 'owner-a', type: 'installments', installmentCount: 3, createdAt: CREATED_AT })

    expect(recurrence.type).toBe(RecurrenceType.Installments)
    expect(recurrence.installmentCount).toBe(3)
    expect(recurrence.series).toBeNull()
  })

  it('deve converter nos dois sentidos a repetição "Padrão" da despesa, com a data final (RN-0060, RN-0062)', () => {
    const recurrence = makeStandardRecurrence(
      { endDate: LocalDate.parse('2027-12-10'), debitCardId: new UniqueEntityID('debit-card-1'), createdAt: CREATED_AT },
      new UniqueEntityID('recurrence-1'),
    )

    const restored = DrizzleRecurrenceMapper.toDomain(DrizzleRecurrenceMapper.toPersistence(recurrence) as RecurrenceRecord)

    expect(restored).toEqual(recurrence)
  })

  it('deve ler do banco a repetição encerrada antes da sua data inicial (RN-0111)', () => {
    const recurrence = makeStandardRecurrence({ startDate: LocalDate.parse('2027-01-10') })

    recurrence.endOn(LocalDate.parse('2026-12-17'))

    const restored = DrizzleRecurrenceMapper.toDomain(DrizzleRecurrenceMapper.toPersistence(recurrence) as RecurrenceRecord)

    expect(restored.series?.endDate).toEqual(LocalDate.parse('2026-12-17'))
  })

  it('deve converter nos dois sentidos a repetição "Padrão" da transferência, sem data final nem descrição (RN-0043, RN-0044)', () => {
    const recurrence = makeStandardRecurrence({
      type: TransactionType.Transfer,
      categoryId: null,
      destinationAccountId: new UniqueEntityID('account-2'),
      description: null,
      createdAt: CREATED_AT,
    })

    const restored = DrizzleRecurrenceMapper.toDomain(DrizzleRecurrenceMapper.toPersistence(recurrence) as RecurrenceRecord)

    expect(restored).toEqual(recurrence)
  })

  it('deve converter as tags da série em vínculos sem repetição e de volta (RN-0037)', () => {
    const tagIds = ['tag-1', 'tag-2', 'tag-1'].map(tagId => new UniqueEntityID(tagId))
    const recurrence = makeStandardRecurrence({ tagIds }, new UniqueEntityID('recurrence-1'))

    const tagRecords = DrizzleRecurrenceMapper.toTagsPersistence(recurrence)
    const restored = DrizzleRecurrenceMapper.toDomain(DrizzleRecurrenceMapper.toPersistence(recurrence) as RecurrenceRecord, ['tag-1', 'tag-2'])

    expect(tagRecords).toEqual([
      { recurrenceId: 'recurrence-1', tagId: 'tag-1' },
      { recurrenceId: 'recurrence-1', tagId: 'tag-2' },
    ])
    expect(restored.series?.template.tagIds.map(tagId => tagId.toString())).toEqual(['tag-1', 'tag-2'])
  })

  it('deve converter nos dois sentidos o trecho da série dividida, com a origem e as datas já gravadas (RN-0066, RN-0067)', () => {
    const savedDates = [LocalDate.parse('2027-01-10'), LocalDate.parse('2027-03-10')]
    const recurrence = makeStandardRecurrence({ savedDates, createdAt: CREATED_AT }, new UniqueEntityID('recurrence-1'))

    const next = recurrence.splitAt(LocalDate.parse('2027-02-10'))

    const savedDateRecords = DrizzleRecurrenceMapper.toSavedDatesPersistence(next)
    const restored = DrizzleRecurrenceMapper.toDomain(DrizzleRecurrenceMapper.toPersistence(next) as RecurrenceRecord, [], ['2027-03-10'])

    expect(savedDateRecords).toEqual([{ recurrenceId: next.id.toString(), date: '2027-03-10' }])
    expect(restored).toEqual(next)
    expect(restored.originId.toString()).toBe('recurrence-1')
  })
})
