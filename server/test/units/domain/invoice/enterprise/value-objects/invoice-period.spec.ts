import { describe, expect, it } from 'vitest'

import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'

function period(start: string, closingDate: string): InvoicePeriod {
  return InvoicePeriod.create({ start: LocalDate.parse(start), closingDate: LocalDate.parse(closingDate) })
}

describe('InvoicePeriod', () => {
  describe('create', () => {
    it('deve aceitar o período de um dia só', () => {
      const oneDay = period('2026-12-04', '2026-12-04')

      expect(oneDay.start.toString()).toBe('2026-12-04')
      expect(oneDay.closingDate.toString()).toBe('2026-12-04')
    })

    it('deve recusar o início posterior à data de fechamento', () => {
      expect(() => period('2026-12-05', '2026-12-04')).toThrow(InvariantError)
    })
  })

  describe('containing', () => {
    it.each([
      ['2026-12-03', '2026-11-04', '2026-12-03'],
      ['2026-12-04', '2026-12-04', '2027-01-03'],
      ['2026-11-04', '2026-11-04', '2026-12-03'],
      ['2026-12-20', '2026-12-04', '2027-01-03'],
    ])('deve pôr a data %s no período de %s a %s com fechamento no dia 3 (RN-0053)', (date, start, closingDate) => {
      const result = InvoicePeriod.containing(LocalDate.parse(date), 3)

      expect(result.start.toString()).toBe(start)
      expect(result.closingDate.toString()).toBe(closingDate)
    })

    it.each([
      ['2027-01-31', '2027-01-01', '2027-01-31'],
      ['2027-02-28', '2027-02-01', '2027-02-28'],
      ['2027-03-01', '2027-03-01', '2027-03-31'],
      ['2028-02-29', '2028-02-01', '2028-02-29'],
      ['2026-04-30', '2026-04-01', '2026-04-30'],
    ])('deve ajustar o fechamento no dia 31 ao último dia do mês para a data %s (RN-0020, RN-0053)', (date, start, closingDate) => {
      const result = InvoicePeriod.containing(LocalDate.parse(date), 31)

      expect(result.start.toString()).toBe(start)
      expect(result.closingDate.toString()).toBe(closingDate)
    })

    it('deve começar o período no dia seguinte ao fechamento ajustado de fevereiro quando o fechamento é no dia 30 (RN-0020)', () => {
      const result = InvoicePeriod.containing(LocalDate.parse('2027-03-01'), 30)

      expect(result.start.toString()).toBe('2027-03-01')
      expect(result.closingDate.toString()).toBe('2027-03-30')
    })

    it('deve fechar no dia 1 com o período começando no dia 2 do mês anterior (RN-0053)', () => {
      const result = InvoicePeriod.containing(LocalDate.parse('2026-12-02'), 1)

      expect(result.start.toString()).toBe('2026-12-02')
      expect(result.closingDate.toString()).toBe('2027-01-01')
    })
  })

  describe('contains', () => {
    const november = period('2026-11-04', '2026-12-03')

    it.each(['2026-11-04', '2026-11-20', '2026-12-03'])('deve conter a data %s (RN-0053)', date => {
      expect(november.contains(LocalDate.parse(date))).toBe(true)
    })

    it.each(['2026-11-03', '2026-12-04'])('não deve conter a data %s (RN-0053)', date => {
      expect(november.contains(LocalDate.parse(date))).toBe(false)
    })
  })

  describe('dueDateFor', () => {
    it('deve vencer no mesmo mês do fechamento quando o dia de vencimento é maior que o de fechamento (RN-0181)', () => {
      expect(period('2026-11-04', '2026-12-03').dueDateFor(10).toString()).toBe('2026-12-10')
    })

    it.each([5, 10])('deve vencer no mês seguinte ao fechamento quando o dia de vencimento %s é menor ou igual ao de fechamento (RN-0181)', dueDay => {
      expect(period('2026-11-11', '2026-12-10').dueDateFor(dueDay).toString()).toBe(`2027-01-${String(dueDay).padStart(2, '0')}`)
    })

    it('deve ajustar o vencimento no dia 31 ao último dia de fevereiro (RN-0020, RN-0181)', () => {
      expect(period('2027-01-11', '2027-02-10').dueDateFor(31).toString()).toBe('2027-02-28')
    })

    it('deve vencer no mês seguinte quando o vencimento ajustado coincide com o fechamento ajustado (RN-0020, RN-0181)', () => {
      expect(period('2027-02-01', '2027-02-28').dueDateFor(30).toString()).toBe('2027-03-30')
    })
  })

  describe('middleDate', () => {
    it.each([
      ['2027-01-11', '2027-02-10', '2027-01-26'],
      ['2027-01-11', '2027-01-20', '2027-01-15'],
      ['2027-01-11', '2027-01-12', '2027-01-11'],
      ['2027-01-11', '2027-01-11', '2027-01-11'],
    ])('deve devolver um dia do meio do período de %s a %s', (start, closingDate, middleDate) => {
      expect(period(start, closingDate).middleDate.toString()).toBe(middleDate)
    })
  })

  describe('clampedBetween', () => {
    const computed = period('2026-11-21', '2026-12-20')

    it('deve manter o período quando não há Fatura vizinha', () => {
      const result = computed.clampedBetween(null, null)

      expect(result.equals(computed)).toBe(true)
    })

    it('deve manter o período quando as Faturas vizinhas não o alcançam', () => {
      const result = computed.clampedBetween(LocalDate.parse('2026-11-20'), LocalDate.parse('2026-12-21'))

      expect(result.equals(computed)).toBe(true)
    })

    it('deve começar no dia seguinte ao fechamento da Fatura anterior que invade o período (RN-0182, RN-0213)', () => {
      const result = computed.clampedBetween(LocalDate.parse('2026-12-10'), null)

      expect(result.start.toString()).toBe('2026-12-11')
      expect(result.closingDate.toString()).toBe('2026-12-20')
    })

    it('deve fechar no dia anterior ao início da Fatura seguinte que invade o período (RN-0182, RN-0214)', () => {
      const result = computed.clampedBetween(null, LocalDate.parse('2026-12-11'))

      expect(result.start.toString()).toBe('2026-11-21')
      expect(result.closingDate.toString()).toBe('2026-12-10')
    })
  })
})
