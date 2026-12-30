import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceFrequency } from '@domain/transaction/enterprise/entities/recurrence-frequency'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { TransactionOrigin } from '@domain/transaction/enterprise/entities/transaction-origin'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { makeStandardRecurrence } from '@tests/factories/make-recurrence'
import { makeTransaction } from '@tests/factories/make-transaction'

const JANUARY_31 = LocalDate.parse('2027-01-31')

function createInstallments(installmentCount: number): Recurrence {
  return Recurrence.create({ ownerId: new UniqueEntityID('owner-a'), type: RecurrenceType.Installments, installmentCount }, new UniqueEntityID('recurrence-1'))
}

function amountsOf(recurrence: Recurrence, amountInCents: number): number[] {
  return recurrence.planInstallments(Money.fromCents(amountInCents), JANUARY_31).map(({ amount }) => amount.amountInCents)
}

describe('Recurrence', () => {
  it('deve criar a repetição do tipo "Parcelas" com o dono e a quantidade mínima de 2 (RN-0060, RN-0064, RN-0010)', () => {
    const recurrence = createInstallments(2)

    expect(recurrence.ownerId.toString()).toBe('owner-a')
    expect(recurrence.type).toBe(RecurrenceType.Installments)
    expect(recurrence.installmentCount).toBe(2)
    expect(recurrence.createdAt).toBeInstanceOf(Date)
  })

  it.each([-1, 0, 1, 2.5])('deve recusar a quantidade de %d parcelas (RN-0064)', installmentCount => {
    expect(() => createInstallments(installmentCount)).toThrow(InvariantError)
  })

  it('deve recusar a repetição do tipo "Parcelas" sem a quantidade de parcelas (RN-0064)', () => {
    const ownerId = new UniqueEntityID('owner-a')

    expect(() => Recurrence.create({ ownerId, type: RecurrenceType.Installments, installmentCount: null })).toThrow(InvariantError)
  })

  it('deve recusar a quantidade de parcelas na repetição do tipo "Padrão" (RN-0060, RN-0064)', () => {
    const { ownerId, series } = makeStandardRecurrence()

    expect(() => Recurrence.create({ ownerId, type: RecurrenceType.Standard, installmentCount: 2, series })).toThrow(InvariantError)
  })

  it('deve recusar a repetição do tipo "Padrão" sem a frequência e os dados das ocorrências (RN-0061)', () => {
    const ownerId = new UniqueEntityID('owner-a')

    expect(() => Recurrence.create({ ownerId, type: RecurrenceType.Standard, installmentCount: null })).toThrow(InvariantError)
  })

  it('deve recusar a frequência na repetição do tipo "Parcelas" (RN-0060, RN-0061)', () => {
    const { ownerId, series } = makeStandardRecurrence()

    expect(() => Recurrence.create({ ownerId, type: RecurrenceType.Installments, installmentCount: 2, series })).toThrow(InvariantError)
  })

  it('deve ficar sem ocorrências quando a data final é a própria data da transação (RN-0062)', () => {
    const startDate = LocalDate.parse('2026-12-10')

    expect(makeStandardRecurrence({ startDate, endDate: startDate }).listOccurrences({ to: LocalDate.parse('2027-12-31') })).toEqual([])
  })

  it('deve calcular as ocorrências como transações "Previstas" com os dados da série, vinculadas a ela (RN-0063, RN-0204)', () => {
    const recurrence = makeStandardRecurrence(
      {
        ownerId: new UniqueEntityID('owner-a'),
        startDate: JANUARY_31,
        accountId: new UniqueEntityID('account-1'),
        categoryId: new UniqueEntityID('category-1'),
        debitCardId: new UniqueEntityID('debit-card-1'),
        amount: Money.fromCents(120000),
        description: 'Aluguel',
        tagIds: [new UniqueEntityID('tag-1')],
        createdAt: new Date('2027-01-31T12:00:00Z'),
      },
      new UniqueEntityID('recurrence-1'),
    )

    const [occurrence] = recurrence.listOccurrences({ from: LocalDate.parse('2027-02-01'), to: LocalDate.parse('2027-02-28') })

    expect(occurrence.isOwnedBy('owner-a')).toBe(true)
    expect(occurrence.recurrenceId?.toString()).toBe('recurrence-1')
    expect(occurrence.installment).toBeNull()
    expect(occurrence.date.toString()).toBe('2027-02-28')
    expect(occurrence.status).toBe(TransactionStatus.Planned)
    expect(occurrence.origin).toBe(TransactionOrigin.Manual)
    expect(occurrence.accountId.toString()).toBe('account-1')
    expect(occurrence.categoryId?.toString()).toBe('category-1')
    expect(occurrence.debitCardId?.toString()).toBe('debit-card-1')
    expect(occurrence.type).toBe(TransactionType.Expense)
    expect(occurrence.amount.amountInCents).toBe(120000)
    expect(occurrence.description).toBe('Aluguel')
    expect(occurrence.tagIds.map(tagId => tagId.toString())).toEqual(['tag-1'])
    expect(occurrence.createdAt).toEqual(new Date('2027-01-31T12:00:00Z'))
  })

  it('deve deixar fora das ocorrências calculadas a data da transação marcada, que já está gravada (RN-0063)', () => {
    const recurrence = makeStandardRecurrence({ startDate: JANUARY_31 })

    const occurrences = recurrence.listOccurrences({ from: LocalDate.parse('2027-01-01'), to: LocalDate.parse('2027-03-31') })

    expect(occurrences.map(({ date }) => date.toString())).toEqual(['2027-02-28', '2027-03-31'])
  })

  it('deve calcular as ocorrências até a data final, inclusive (RN-0062)', () => {
    const recurrence = makeStandardRecurrence({ startDate: JANUARY_31, frequency: RecurrenceFrequency.Weekly, endDate: LocalDate.parse('2027-02-14') })

    const occurrences = recurrence.listOccurrences({ to: LocalDate.parse('2027-12-31') })

    expect(occurrences.map(({ date }) => date.toString())).toEqual(['2027-02-07', '2027-02-14'])
  })

  it('deve responder sem ocorrências na repetição do tipo "Parcelas", que as grava na criação (RN-0064)', () => {
    const recurrence = createInstallments(2)
    const to = LocalDate.parse('2027-12-31')

    recurrence.removeTag(new UniqueEntityID('tag-1'))

    expect(recurrence.listOccurrences({ to })).toEqual([])
    expect(recurrence.sumOccurrencesFor(new UniqueEntityID('account-1'), { to }).amountInCents).toBe(0)
  })

  it('deve somar as ocorrências com o sinal que elas têm para cada conta da transferência (RN-0044, RN-0205)', () => {
    const accountId = new UniqueEntityID('account-1')
    const destinationAccountId = new UniqueEntityID('account-2')
    const until = LocalDate.parse('2027-03-31')

    const recurrence = makeStandardRecurrence({
      startDate: JANUARY_31,
      type: TransactionType.Transfer,
      categoryId: null,
      accountId,
      destinationAccountId,
      amount: Money.fromCents(1000),
    })

    expect(recurrence.sumOccurrencesFor(accountId, { to: until }).amountInCents).toBe(-2000)
    expect(recurrence.sumOccurrencesFor(destinationAccountId, { to: until }).amountInCents).toBe(2000)
  })

  describe('endOn', () => {
    const today = LocalDate.parse('2026-12-17')

    it.each([
      ['sem data final', null, '2026-12-17'],
      ['com data final futura', '2027-06-10', '2026-12-17'],
      ['com data final no próprio dia', '2026-12-17', '2026-12-17'],
      ['já encerrada, que não é reaberta', '2026-12-16', '2026-12-16'],
    ])('deve fixar a data final da repetição %s (RN-0111)', (_, endDate, expected) => {
      const recurrence = makeStandardRecurrence({ endDate: endDate === null ? null : LocalDate.parse(endDate) })

      recurrence.endOn(today)

      expect(recurrence.series?.endDate?.toString()).toBe(expected)
    })

    it('deve deixar sem ocorrências a repetição encerrada antes da sua data inicial (RN-0111)', () => {
      const to = LocalDate.parse('2028-12-31')
      const accountId = new UniqueEntityID('account-1')
      const recurrence = makeStandardRecurrence({ startDate: LocalDate.parse('2027-01-10'), type: TransactionType.Income, accountId })

      recurrence.endOn(today)

      expect(recurrence.series?.endDate).toEqual(today)
      expect(recurrence.listOccurrences({ to })).toEqual([])
      expect(recurrence.sumOccurrencesFor(accountId, { to }).amountInCents).toBe(0)
    })

    it('deve manter sem data final a repetição do tipo "Parcelas" (RN-0060)', () => {
      const recurrence = createInstallments(2)

      recurrence.endOn(today)

      expect(recurrence.series).toBeNull()
    })
  })

  it('deve recusar a divisão em parcelas da repetição do tipo "Padrão" (RN-0060)', () => {
    const recurrence = makeStandardRecurrence()

    expect(() => recurrence.planInstallments(Money.fromCents(10000), JANUARY_31)).toThrow(InvariantError)
  })

  it('deve identificar cada parcela pelo número e pelo total, vinculada à repetição (RN-0064)', () => {
    const planned = createInstallments(3).planInstallments(Money.fromCents(10000), JANUARY_31)

    expect(planned.map(({ installment }) => [installment.recurrenceId, installment.number, installment.total])).toEqual([
      ['recurrence-1', 1, 3],
      ['recurrence-1', 2, 3],
      ['recurrence-1', 3, 3],
    ])
  })

  it('deve aplicar a diferença de arredondamento na primeira parcela, sem mudar a soma (RN-0065, RNF-0004)', () => {
    const amounts = amountsOf(createInstallments(3), 10000)

    expect(amounts).toEqual([3334, 3333, 3333])
    expect(amounts.reduce((sum, amount) => sum + amount, 0)).toBe(10000)
  })

  it('deve dividir em partes iguais o valor exato (RN-0065)', () => {
    expect(amountsOf(createInstallments(3), 9000)).toEqual([3000, 3000, 3000])
  })

  it('deve aceitar o valor que deixa um centavo por parcela e recusar um centavo a menos (RN-0041)', () => {
    const recurrence = createInstallments(3)

    expect(amountsOf(recurrence, 3)).toEqual([1, 1, 1])
    expect(() => amountsOf(recurrence, 2)).toThrow(InvariantError)
  })

  it('deve manter o dia nos meses seguintes, ajustando ao último dia sem acumular o ajuste (RN-0197)', () => {
    const planned = createInstallments(4).planInstallments(Money.fromCents(10000), JANUARY_31)

    expect(planned.map(({ date }) => date.toString())).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30'])
  })

  it('deve atravessar a virada do ano e o fevereiro bissexto (RN-0197)', () => {
    const planned = createInstallments(3).planInstallments(Money.fromCents(10000), LocalDate.parse('2027-12-30'))

    expect(planned.map(({ date }) => date.toString())).toEqual(['2027-12-30', '2028-01-30', '2028-02-29'])
  })

  it('deve estar ativa sem data final ou com data final depois da data informada (RN-0062, RN-0109)', () => {
    const date = LocalDate.parse('2026-12-28')
    const endingOn = (endDate: string) => makeStandardRecurrence({ endDate: LocalDate.parse(endDate) })

    expect(makeStandardRecurrence().isActiveOn(date)).toBe(true)
    expect(endingOn('2026-12-29').isActiveOn(date)).toBe(true)
    expect(endingOn('2026-12-28').isActiveOn(date)).toBe(false)
  })

  it('deve responder se há ocorrência além da transação marcada até a data (RN-0063, RN-0204)', () => {
    const recurrence = makeStandardRecurrence({ startDate: LocalDate.parse('2026-12-10') })

    expect(recurrence.hasOccurrences({ to: LocalDate.parse('2027-01-09') })).toBe(false)
    expect(recurrence.hasOccurrences({ to: LocalDate.parse('2027-01-10') })).toBe(true)
  })

  it('deve responder se resta alguma ocorrência não gravada na repetição inteira (RN-0063, RN-0204)', () => {
    const startDate = LocalDate.parse('2026-12-10')
    const endingOn = (endDate: string) => makeStandardRecurrence({ startDate, endDate: LocalDate.parse(endDate) })

    expect(makeStandardRecurrence({ startDate }).hasUnsavedOccurrences()).toBe(true)
    expect(endingOn('2027-01-10').hasUnsavedOccurrences()).toBe(true)
    expect(endingOn('2027-01-09').hasUnsavedOccurrences()).toBe(false)
    expect(endingOn('2027-01-10').hasUnsavedOccurrences(LocalDate.parse('2027-01-11'))).toBe(false)
    expect(createInstallments(2).hasUnsavedOccurrences()).toBe(false)
  })

  it('não deve estar ativa nem ter ocorrências na repetição do tipo "Parcelas" (RN-0060)', () => {
    const recurrence = createInstallments(2)

    expect(recurrence.isActiveOn(JANUARY_31)).toBe(false)
    expect(recurrence.hasOccurrences({ to: JANUARY_31 })).toBe(false)
  })

  describe('ocorrências gravadas', () => {
    const startDate = LocalDate.parse('2026-12-10')
    const february = LocalDate.parse('2027-02-10')
    const until = LocalDate.parse('2027-03-31')

    function saveOccurrence(recurrence: Recurrence, date: LocalDate): void {
      const occurrence = recurrence.findOccurrence(date)

      if (occurrence) {
        recurrence.markAsSaved(occurrence)
      }
    }

    it('deve deixar de calcular e de somar a ocorrência gravada (RN-0063)', () => {
      const accountId = new UniqueEntityID('account-1')
      const recurrence = makeStandardRecurrence({ startDate, accountId, amount: Money.fromCents(1000) })

      saveOccurrence(recurrence, february)

      expect(recurrence.listOccurrences({ to: until }).map(({ date }) => date.toString())).toEqual(['2027-01-10', '2027-03-10'])
      expect(recurrence.sumOccurrencesFor(accountId, { to: until }).amountInCents).toBe(-2000)
      expect(recurrence.hasOccurrences({ from: february, to: february })).toBe(false)
      expect(recurrence.findOccurrence(february)).toBeNull()
    })

    it('não deve descontar da soma a ocorrência gravada depois da data final (RN-0063, RN-0111)', () => {
      const accountId = new UniqueEntityID('account-1')
      const recurrence = makeStandardRecurrence({ startDate, accountId, amount: Money.fromCents(1000) })

      saveOccurrence(recurrence, february)
      recurrence.endOn(LocalDate.parse('2027-01-10'))

      expect(recurrence.sumOccurrencesFor(accountId, { to: until }).amountInCents).toBe(-1000)
    })

    it('deve recusar a gravação da mesma ocorrência duas vezes e a da transação marcada (RN-0063)', () => {
      const recurrence = makeStandardRecurrence({ startDate })
      const occurrence = recurrence.findOccurrence(february)!
      const marked = makeTransaction({ recurrenceId: recurrence.id })

      recurrence.markAsSaved(occurrence)

      expect(() => recurrence.markAsSaved(occurrence)).toThrow(InvariantError)
      expect(() => recurrence.markAsSaved(marked)).toThrow(InvariantError)
      expect(() => createInstallments(2).markAsSaved(occurrence)).toThrow(InvariantError)
    })
  })

  describe('skipOccurrence', () => {
    it('deve deixar de calcular só a ocorrência da data (RN-0066)', () => {
      const recurrence = makeStandardRecurrence()

      recurrence.skipOccurrence(LocalDate.parse('2027-02-10'))

      expect(recurrence.listOccurrences({ to: LocalDate.parse('2027-03-31') }).map(({ date }) => date.toString())).toEqual(['2027-01-10', '2027-03-10'])
    })

    it('deve recusar a data que a série não calcula e a repetição do tipo "Parcelas" (RN-0063)', () => {
      const february = LocalDate.parse('2027-02-10')

      expect(() => makeStandardRecurrence({ savedDates: [february] }).skipOccurrence(february)).toThrow(InvariantError)
      expect(() => createInstallments(2).skipOccurrence(february)).toThrow(InvariantError)
    })
  })

  describe('endBefore', () => {
    it('deve terminar na última ocorrência antes da data, sem as datas gravadas seguintes (RN-0066)', () => {
      const january = LocalDate.parse('2027-01-10')
      const savedDates = [january, LocalDate.parse('2027-04-10')]
      const recurrence = makeStandardRecurrence({ savedDates })

      recurrence.endBefore(LocalDate.parse('2027-03-10'))

      expect(recurrence.series?.endDate?.toString()).toBe('2027-02-10')
      expect(recurrence.series?.savedDates).toEqual([january])
    })

    it('deve recusar a data em que a série começa (RN-0066)', () => {
      const recurrence = makeStandardRecurrence({ startDate: JANUARY_31 })

      expect(() => recurrence.endBefore(JANUARY_31)).toThrow(InvariantError)
    })
  })

  describe('splitAt', () => {
    const february28 = LocalDate.parse('2027-02-28')
    const until = LocalDate.parse('2027-04-30')

    it('deve dividir a série sem perder ocorrência e mantendo o dia original nas seguintes (RN-0066, RN-0200)', () => {
      const recurrence = makeStandardRecurrence({ startDate: JANUARY_31, endDate: until })

      const next = recurrence.splitAt(february28)

      expect(recurrence.listOccurrences({ to: until })).toEqual([])
      expect(recurrence.series?.endDate).toEqual(JANUARY_31)
      expect(next.listOccurrences({ to: until }).map(({ date }) => date.toString())).toEqual(['2027-02-28', '2027-03-31', '2027-04-30'])
      expect(next.sumOccurrencesFor(next.series!.template.accountId, { to: until })).toEqual(Money.fromCents(-4590 * 3))
      expect(next.series?.endDate).toEqual(until)
    })

    it('deve terminar o primeiro trecho na última ocorrência dele, e não na véspera da divisão (RN-0066, RN-0109)', () => {
      const recurrence = makeStandardRecurrence({ startDate: JANUARY_31 })

      recurrence.splitAt(LocalDate.parse('2027-04-30'))

      expect(recurrence.series?.endDate?.toString()).toBe('2027-03-31')
    })

    it('não deve deixar ativo o primeiro trecho que ficou sem ocorrências (RN-0066, RN-0109)', () => {
      const recurrence = makeStandardRecurrence({ startDate: JANUARY_31, savedDates: [february28] })

      recurrence.splitAt(LocalDate.parse('2027-03-31'))

      expect(recurrence.isActiveOn(JANUARY_31)).toBe(false)
      expect(recurrence.hasUnsavedOccurrences()).toBe(false)
    })

    it('deve manter a mesma origem nas divisões seguintes (RN-0066)', () => {
      const recurrence = makeStandardRecurrence({ startDate: JANUARY_31 }, new UniqueEntityID('recurrence-1'))

      const next = recurrence.splitAt(february28)
      const last = next.splitAt(LocalDate.parse('2027-03-31'))

      expect([recurrence, next, last].map(({ originId }) => originId.toString())).toEqual(['recurrence-1', 'recurrence-1', 'recurrence-1'])
      expect(next.id.equals(recurrence.id)).toBe(false)
    })

    it('deve separar as datas gravadas entre os dois trechos (RN-0067)', () => {
      const savedDates = [february28, LocalDate.parse('2027-03-31')]
      const recurrence = makeStandardRecurrence({ startDate: JANUARY_31, savedDates })

      const next = recurrence.splitAt(LocalDate.parse('2027-03-31'))

      expect(recurrence.series?.savedDates).toEqual([february28])
      expect(next.series?.savedDates).toEqual([LocalDate.parse('2027-03-31')])
    })

    it.each([
      ['na data inicial', '2027-01-31'],
      ['depois da data final', '2027-05-01'],
    ])('deve recusar a divisão %s (RN-0066)', (_, date) => {
      const recurrence = makeStandardRecurrence({ startDate: JANUARY_31, endDate: until })

      expect(() => recurrence.splitAt(LocalDate.parse(date))).toThrow(InvariantError)
    })
  })

  it('não deve ter dados de ocorrência para editar na repetição do tipo "Parcelas" (RN-0060)', () => {
    const recurrence = createInstallments(2)

    expect(recurrence.accountIds()).toEqual([])
    expect(recurrence.modelOccurrence()).toBeNull()
    expect(recurrence.reaches(JANUARY_31)).toBe(false)
    expect(() => recurrence.replaceTemplate(makeTransaction())).toThrow(InvariantError)
  })
})
