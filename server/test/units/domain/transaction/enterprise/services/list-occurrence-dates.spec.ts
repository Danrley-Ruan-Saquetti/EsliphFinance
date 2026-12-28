import { afterEach, describe, expect, it, vi } from 'vitest'

import { LocalDate } from '@core/value-objects/local-date'
import { RecurrenceFrequency } from '@domain/transaction/enterprise/entities/recurrence-frequency'
import { countOccurrenceDates, isOccurrenceDate, listOccurrenceDates } from '@domain/transaction/enterprise/services/list-occurrence-dates'

interface Scenario {
  startDate: string
  frequency: RecurrenceFrequency
  endDate?: string
  from: string
  to: string
}

function occurrences({ startDate, frequency, endDate, from, to }: Scenario): string[] {
  const dates = listOccurrenceDates({
    startDate: LocalDate.parse(startDate),
    frequency,
    endDate: endDate === undefined ? null : LocalDate.parse(endDate),
    from: LocalDate.parse(from),
    to: LocalDate.parse(to),
  })

  return dates.map(date => date.toString())
}

describe('isOccurrenceDate', () => {
  it.each([
    ['2026-12-18', RecurrenceFrequency.Weekdays, true],
    ['2026-12-19', RecurrenceFrequency.Weekdays, false],
    ['2026-12-19', RecurrenceFrequency.Weekends, true],
    ['2026-12-18', RecurrenceFrequency.Weekends, false],
    ['2027-02-28', RecurrenceFrequency.EndOfMonth, true],
    ['2027-02-27', RecurrenceFrequency.EndOfMonth, false],
    ['2027-01-31', RecurrenceFrequency.Monthly, true],
  ])('deve dizer se %s é uma data da frequência %s (RN-0061, RN-0198, RN-0199)', (date, frequency, expected) => {
    expect(isOccurrenceDate(LocalDate.parse(date), frequency)).toBe(expected)
  })
})

describe('countOccurrenceDates', () => {
  const START_DATES = ['2027-01-31', '2028-02-29', '2027-02-28', '2027-01-02', '2027-01-04', '2027-06-15']
  const INTERVAL_LENGTHS_IN_DAYS = [0, 1, 5, 6, 7, 8, 27, 28, 29, 30, 31, 59, 365, 366, 800]
  const END_DATES = [null, LocalDate.parse('2027-07-31')]

  it.each(Object.values(RecurrenceFrequency))('deve contar o mesmo que a listagem na frequência %s, em qualquer intervalo (RN-0061, RN-0062, RN-0200)', frequency => {
    const inputs = START_DATES.map(text => LocalDate.parse(text)).flatMap(startDate =>
      Array.from({ length: 70 }, (_, offset) => startDate.addDays(offset - 5)).flatMap(from =>
        INTERVAL_LENGTHS_IN_DAYS.flatMap(length => END_DATES.map(endDate => ({ startDate, frequency, endDate, from, to: from.addDays(length) }))),
      ),
    )

    const divergent = inputs.filter(input => countOccurrenceDates(input) !== listOccurrenceDates(input).length)

    expect(divergent).toEqual([])
  })

  it('deve contar sem percorrer as datas da série iniciada no ano 1', () => {
    const addDays = vi.spyOn(LocalDate.prototype, 'addDays')

    const count = countOccurrenceDates({
      startDate: LocalDate.parse('0001-01-01'),
      frequency: RecurrenceFrequency.Weekdays,
      endDate: null,
      from: LocalDate.parse('0001-01-01'),
      to: LocalDate.parse('9999-12-31'),
    })

    const calls = addDays.mock.calls.length

    addDays.mockRestore()

    expect(count).toBe(2608615)
    expect(calls).toBeLessThan(7)
  })
})

describe('listOccurrenceDates', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('frequências', () => {
    it('deve gerar todos os dias na frequência "Diária" (RN-0061)', () => {
      const dates = occurrences({ startDate: '2026-12-30', frequency: RecurrenceFrequency.Daily, from: '2026-12-30', to: '2027-01-02' })

      expect(dates).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
    })

    it('deve gerar de segunda a sexta-feira, inclusive no feriado, na frequência "Dias da Semana" (RN-0061, RN-0198)', () => {
      const dates = occurrences({ startDate: '2026-12-24', frequency: RecurrenceFrequency.Weekdays, from: '2026-12-24', to: '2027-01-02' })

      expect(dates).toEqual(['2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'])
    })

    it('deve gerar no sábado e no domingo na frequência "Fim de Semana" (RN-0061, RN-0199)', () => {
      const dates = occurrences({ startDate: '2026-12-26', frequency: RecurrenceFrequency.Weekends, from: '2026-12-26', to: '2027-01-04' })

      expect(dates).toEqual(['2026-12-26', '2026-12-27', '2027-01-02', '2027-01-03'])
    })

    it.each([
      ['Semanalmente', RecurrenceFrequency.Weekly, ['2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25']],
      ['A cada 2 semanas', RecurrenceFrequency.EveryTwoWeeks, ['2026-12-28', '2027-01-11', '2027-01-25']],
      ['A cada 4 semanas', RecurrenceFrequency.EveryFourWeeks, ['2026-12-28', '2027-01-25']],
    ])('deve manter o dia da semana da data inicial na frequência "%s" (RN-0061)', (_, frequency, expected) => {
      const dates = occurrences({ startDate: '2026-12-28', frequency, from: '2026-12-28', to: '2027-01-31' })

      expect(dates).toEqual(expected)
    })

    it.each([
      ['Mensalmente', RecurrenceFrequency.Monthly, ['2026-11-15', '2026-12-15', '2027-01-15']],
      ['A cada 2 meses', RecurrenceFrequency.EveryTwoMonths, ['2026-11-15', '2027-01-15', '2027-03-15']],
      ['A cada 3 meses', RecurrenceFrequency.EveryThreeMonths, ['2026-11-15', '2027-02-15', '2027-05-15']],
      ['A cada 4 meses', RecurrenceFrequency.EveryFourMonths, ['2026-11-15', '2027-03-15', '2027-07-15']],
      ['A cada 6 meses', RecurrenceFrequency.EverySixMonths, ['2026-11-15', '2027-05-15', '2027-11-15']],
      ['Anualmente', RecurrenceFrequency.Yearly, ['2026-11-15', '2027-11-15', '2028-11-15']],
    ])('deve manter o dia do mês da data inicial na frequência "%s" (RN-0061)', (_, frequency, expected) => {
      const dates = occurrences({ startDate: '2026-11-15', frequency, from: '2026-11-15', to: expected[2] })

      expect(dates).toEqual(expected)
    })

    it('deve gerar no último dia de cada mês na frequência "Fim do mês" (RN-0061)', () => {
      const dates = occurrences({ startDate: '2027-01-31', frequency: RecurrenceFrequency.EndOfMonth, from: '2027-01-31', to: '2027-04-30' })

      expect(dates).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30'])
    })

    it('deve acompanhar o último dia do mês na frequência "Fim do mês" iniciada em 28/02 (RN-0061)', () => {
      const dates = occurrences({ startDate: '2027-02-28', frequency: RecurrenceFrequency.EndOfMonth, from: '2027-02-28', to: '2027-04-30' })

      expect(dates).toEqual(['2027-02-28', '2027-03-31', '2027-04-30'])
    })
  })

  describe('data inicial fora da frequência', () => {
    it('deve começar na segunda-feira quando "Dias da Semana" inicia no sábado (RN-0061, RN-0198)', () => {
      const dates = occurrences({ startDate: '2026-12-26', frequency: RecurrenceFrequency.Weekdays, from: '2026-12-26', to: '2026-12-29' })

      expect(dates).toEqual(['2026-12-28', '2026-12-29'])
    })

    it('deve começar no sábado quando "Fim de Semana" inicia em dia útil (RN-0061, RN-0199)', () => {
      const dates = occurrences({ startDate: '2026-12-30', frequency: RecurrenceFrequency.Weekends, from: '2026-12-30', to: '2027-01-04' })

      expect(dates).toEqual(['2027-01-02', '2027-01-03'])
    })

    it('deve começar no último dia do mês da data inicial quando "Fim do mês" inicia no meio do mês (RN-0061)', () => {
      const dates = occurrences({ startDate: '2027-01-10', frequency: RecurrenceFrequency.EndOfMonth, from: '2027-01-10', to: '2027-02-28' })

      expect(dates).toEqual(['2027-01-31', '2027-02-28'])
    })
  })

  describe('dia que não existe no mês', () => {
    it('deve ajustar para o último dia do mês e manter o dia original nas seguintes (RN-0200)', () => {
      const dates = occurrences({ startDate: '2027-01-31', frequency: RecurrenceFrequency.Monthly, from: '2027-01-31', to: '2027-05-31' })

      expect(dates).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31'])
    })

    it('deve manter o dia original quando o intervalo começa depois da ocorrência ajustada (RN-0200)', () => {
      const dates = occurrences({ startDate: '2027-01-31', frequency: RecurrenceFrequency.Monthly, from: '2027-03-01', to: '2027-03-31' })

      expect(dates).toEqual(['2027-03-31'])
    })

    it('deve voltar a 29/02 no ano bissexto na frequência "Anualmente" (RN-0200)', () => {
      const dates = occurrences({ startDate: '2028-02-29', frequency: RecurrenceFrequency.Yearly, from: '2028-02-29', to: '2032-12-31' })

      expect(dates).toEqual(['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29'])
    })
  })

  describe('data final', () => {
    it('deve ir até o fim do intervalo quando não há data final (RN-0062)', () => {
      const dates = occurrences({ startDate: '2026-12-01', frequency: RecurrenceFrequency.Weekly, from: '2026-12-01', to: '2026-12-22' })

      expect(dates).toEqual(['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22'])
    })

    it.each([
      ['na véspera de uma ocorrência', '2026-12-14', ['2026-12-01', '2026-12-08']],
      ['no dia de uma ocorrência', '2026-12-15', ['2026-12-01', '2026-12-08', '2026-12-15']],
      ['depois do fim do intervalo', '2027-06-30', ['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22']],
      ['antes da data inicial', '2026-11-30', []],
    ])('deve respeitar a data final %s (RN-0062)', (_, endDate, expected) => {
      const dates = occurrences({ startDate: '2026-12-01', frequency: RecurrenceFrequency.Weekly, endDate, from: '2026-12-01', to: '2026-12-22' })

      expect(dates).toEqual(expected)
    })
  })

  describe('intervalo consultado', () => {
    it('deve começar na data inicial quando o intervalo começa antes dela', () => {
      const dates = occurrences({ startDate: '2026-12-15', frequency: RecurrenceFrequency.Monthly, from: '2026-10-01', to: '2027-01-31' })

      expect(dates).toEqual(['2026-12-15', '2027-01-15'])
    })

    it('deve incluir as ocorrências nas duas pontas do intervalo', () => {
      const dates = occurrences({ startDate: '2026-12-15', frequency: RecurrenceFrequency.Monthly, from: '2027-01-15', to: '2027-02-15' })

      expect(dates).toEqual(['2027-01-15', '2027-02-15'])
    })

    it('deve deixar de fora as ocorrências vizinhas do intervalo', () => {
      const dates = occurrences({ startDate: '2026-12-15', frequency: RecurrenceFrequency.Monthly, from: '2027-01-16', to: '2027-03-14' })

      expect(dates).toEqual(['2027-02-15'])
    })

    it.each([
      ['termina antes da data inicial', '2026-11-01', '2026-12-14'],
      ['fica entre duas ocorrências', '2026-12-16', '2027-01-14'],
      ['tem o início posterior ao fim', '2027-02-28', '2027-01-01'],
    ])('deve devolver a lista vazia quando o intervalo %s', (_, from, to) => {
      const dates = occurrences({ startDate: '2026-12-15', frequency: RecurrenceFrequency.Monthly, from, to })

      expect(dates).toEqual([])
    })

    it('deve gerar até a última data suportada sem ultrapassá-la', () => {
      const dates = occurrences({ startDate: '9999-10-31', frequency: RecurrenceFrequency.Monthly, from: '9999-10-31', to: '9999-12-31' })

      expect(dates).toEqual(['9999-10-31', '9999-11-30', '9999-12-31'])
    })

    it.each([
      [RecurrenceFrequency.Daily, 'addDays', ['2126-12-01', '2126-12-02', '2126-12-03']],
      [RecurrenceFrequency.Monthly, 'addMonths', ['2126-12-01']],
    ] as const)('deve calcular só as datas do intervalo distante na frequência %s', (frequency, addition, expected) => {
      const additions = vi.spyOn(LocalDate.prototype, addition)

      const dates = occurrences({ startDate: '2026-12-01', frequency, from: '2126-12-01', to: '2126-12-03' })

      expect(dates).toEqual(expected)
      expect(additions).toHaveBeenCalledTimes(expected.length)
    })
  })
})
