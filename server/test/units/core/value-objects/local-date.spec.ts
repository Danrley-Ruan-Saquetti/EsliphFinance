import { describe, expect, it } from 'vitest'

import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'

describe('LocalDate', () => {
  it('deve criar a data de calendário a partir de AAAA-MM-DD (RN-0128)', () => {
    const sut = LocalDate.parse('2026-12-04')

    expect(sut.year).toBe(2026)
    expect(sut.month).toBe(12)
    expect(sut.day).toBe(4)
    expect(sut.toString()).toBe('2026-12-04')
  })

  it('deve recusar a entrada com horário (RN-0128)', () => {
    expect(() => LocalDate.parse('2026-12-04T10:00:00Z')).toThrow(InvariantError)
    expect(() => LocalDate.parse('2026-12-04T00:00')).toThrow(InvariantError)
    expect(() => LocalDate.parse('2026-12-04 10:00')).toThrow(InvariantError)
  })

  it('deve recusar a data que não existe no calendário (RN-0128)', () => {
    expect(() => LocalDate.parse('2026-02-30')).toThrow(InvariantError)
    expect(() => LocalDate.parse('2026-02-29')).toThrow(InvariantError)
    expect(() => LocalDate.parse('2026-04-31')).toThrow(InvariantError)
    expect(() => LocalDate.parse('2026-13-01')).toThrow(InvariantError)
    expect(() => LocalDate.parse('2026-00-10')).toThrow(InvariantError)
    expect(() => LocalDate.parse('2026-01-00')).toThrow(InvariantError)
    expect(() => LocalDate.parse('0000-01-01')).toThrow(InvariantError)
  })

  it('deve aceitar 29 de fevereiro em ano bissexto', () => {
    expect(LocalDate.parse('2028-02-29').toString()).toBe('2028-02-29')
    expect(LocalDate.parse('2000-02-29').toString()).toBe('2000-02-29')
  })

  it('deve recusar 29 de fevereiro em ano secular não bissexto', () => {
    expect(() => LocalDate.parse('2100-02-29')).toThrow(InvariantError)
  })

  it('deve recusar a entrada fora do formato AAAA-MM-DD', () => {
    expect(() => LocalDate.parse('04/12/2026')).toThrow(InvariantError)
    expect(() => LocalDate.parse('2026-1-4')).toThrow(InvariantError)
    expect(() => LocalDate.parse('20261204')).toThrow(InvariantError)
    expect(() => LocalDate.parse('')).toThrow(InvariantError)
  })

  it('deve tratar os anos de 1 a 99 sem deslocá-los para o século XX', () => {
    const sut = LocalDate.parse('0050-03-01')

    expect(sut.addDays(-1).toString()).toBe('0050-02-28')
  })

  it('deve informar se o texto é uma data de calendário válida', () => {
    expect(LocalDate.isValid('2026-12-04')).toBe(true)
    expect(LocalDate.isValid('2026-02-30')).toBe(false)
    expect(LocalDate.isValid('2026-12-04T00:00:00Z')).toBe(false)
  })

  it('deve criar a data a partir de ano, mês e dia', () => {
    const sut = LocalDate.create({ year: 2026, month: 1, day: 31 })

    expect(sut.toString()).toBe('2026-01-31')
  })

  it('deve lançar ao criar a partir de ano, mês e dia que não existem', () => {
    expect(() => LocalDate.create({ year: 2026, month: 2, day: 30 })).toThrow(InvariantError)
    expect(() => LocalDate.create({ year: 2026, month: 1.5, day: 1 })).toThrow(InvariantError)
    expect(() => LocalDate.create({ year: 10_000, month: 1, day: 1 })).toThrow(InvariantError)
    expect(() => LocalDate.create({ year: 2026, month: 1, day: Number.NaN })).toThrow(InvariantError)
  })

  it('deve considerar iguais duas datas do mesmo dia', () => {
    const sut = LocalDate.parse('2026-12-04')

    expect(sut.equals(LocalDate.create({ year: 2026, month: 12, day: 4 }))).toBe(true)
    expect(sut.equals(LocalDate.parse('2026-12-05'))).toBe(false)
  })

  it('deve somar dias atravessando o fim do mês e do ano sem alterar a original', () => {
    const sut = LocalDate.parse('2026-12-31')

    const result = sut.addDays(1)

    expect(result.toString()).toBe('2027-01-01')
    expect(sut.toString()).toBe('2026-12-31')
  })

  it('deve subtrair dias com quantidade negativa', () => {
    expect(LocalDate.parse('2028-03-01').addDays(-1).toString()).toBe('2028-02-29')
    expect(LocalDate.parse('2026-03-01').addDays(-1).toString()).toBe('2026-02-28')
  })

  it('deve devolver a mesma data ao somar zero dias', () => {
    expect(LocalDate.parse('2026-12-04').addDays(0).toString()).toBe('2026-12-04')
  })

  it('deve lançar ao somar uma quantidade fracionária de dias', () => {
    expect(() => LocalDate.parse('2026-12-04').addDays(1.5)).toThrow(InvariantError)
  })

  it('deve ajustar para o último dia do mês ao somar um mês a 31/01', () => {
    expect(LocalDate.parse('2026-01-31').addMonths(1).toString()).toBe('2026-02-28')
    expect(LocalDate.parse('2028-01-31').addMonths(1).toString()).toBe('2028-02-29')
    expect(LocalDate.parse('2026-03-31').addMonths(1).toString()).toBe('2026-04-30')
  })

  it('deve manter o dia ao somar meses quando o mês de destino o possui', () => {
    expect(LocalDate.parse('2026-01-15').addMonths(1).toString()).toBe('2026-02-15')
  })

  it('deve somar meses atravessando o ano', () => {
    expect(LocalDate.parse('2026-11-30').addMonths(3).toString()).toBe('2027-02-28')
    expect(LocalDate.parse('2026-01-31').addMonths(12).toString()).toBe('2027-01-31')
  })

  it('deve subtrair meses com quantidade negativa', () => {
    expect(LocalDate.parse('2026-03-31').addMonths(-1).toString()).toBe('2026-02-28')
    expect(LocalDate.parse('2026-01-15').addMonths(-1).toString()).toBe('2025-12-15')
  })

  it('deve calcular cada mês a partir da data original, sem acumular o ajuste', () => {
    const sut = LocalDate.parse('2026-01-31')

    const months = [1, 2, 3].map(offset => sut.addMonths(offset).toString())

    expect(months).toEqual(['2026-02-28', '2026-03-31', '2026-04-30'])
  })

  it('deve lançar ao somar uma quantidade fracionária de meses', () => {
    expect(() => LocalDate.parse('2026-12-04').addMonths(0.5)).toThrow(InvariantError)
  })

  it('deve lançar quando a soma de meses sai do intervalo de anos suportado', () => {
    expect(() => LocalDate.parse('9999-12-01').addMonths(1)).toThrow(InvariantError)
    expect(() => LocalDate.parse('0001-01-01').addMonths(-1)).toThrow(InvariantError)
  })

  it('deve devolver o primeiro dia do mês da data', () => {
    expect(LocalDate.parse('2026-12-17').startOfMonth().toString()).toBe('2026-12-01')
    expect(LocalDate.parse('2026-01-01').startOfMonth().toString()).toBe('2026-01-01')
  })

  it('deve devolver o último dia do mês da data', () => {
    expect(LocalDate.parse('2026-12-17').endOfMonth().toString()).toBe('2026-12-31')
    expect(LocalDate.parse('2026-04-01').endOfMonth().toString()).toBe('2026-04-30')
    expect(LocalDate.parse('2026-02-10').endOfMonth().toString()).toBe('2026-02-28')
    expect(LocalDate.parse('2028-02-10').endOfMonth().toString()).toBe('2028-02-29')
    expect(LocalDate.parse('2026-01-31').endOfMonth().toString()).toBe('2026-01-31')
  })

  it.each([
    ['2026-12-04', '2026-12-04', 0],
    ['2026-12-31', '2027-01-01', 1],
    ['2027-01-01', '2026-12-31', -1],
    ['2028-02-28', '2028-03-01', 2],
    ['0001-01-01', '0002-01-01', 365],
  ])('deve contar os dias de %s até %s', (start, end, expected) => {
    expect(LocalDate.parse(start).daysUntil(LocalDate.parse(end))).toBe(expected)
  })

  it.each([
    ['2026-12-01', '2026-12-31', 0],
    ['2026-12-31', '2027-01-01', 1],
    ['2027-01-01', '2026-12-31', -1],
    ['2026-01-31', '2028-02-01', 25],
  ])('deve contar os meses do calendário de %s até %s, sem olhar o dia', (start, end, expected) => {
    expect(LocalDate.parse(start).calendarMonthsUntil(LocalDate.parse(end))).toBe(expected)
  })

  it.each([
    ['2027-01-01', false],
    ['2027-01-02', true],
    ['2027-01-03', true],
    ['2027-01-04', false],
  ])('deve dizer se %s é fim de semana', (date, expected) => {
    expect(LocalDate.parse(date).isWeekend()).toBe(expected)
  })

  it('deve comparar duas datas pela ordem do calendário', () => {
    const sut = LocalDate.parse('2026-12-04')

    expect(sut.isBefore(LocalDate.parse('2026-12-05'))).toBe(true)
    expect(sut.isBefore(LocalDate.parse('2027-01-01'))).toBe(true)
    expect(sut.isBefore(sut)).toBe(false)
    expect(sut.isAfter(LocalDate.parse('2026-11-30'))).toBe(true)
    expect(sut.isAfter(sut)).toBe(false)
  })
})
