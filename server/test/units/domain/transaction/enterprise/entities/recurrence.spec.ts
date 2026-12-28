import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'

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
    const ownerId = new UniqueEntityID('owner-a')

    expect(() => Recurrence.create({ ownerId, type: RecurrenceType.Standard, installmentCount: 2 })).toThrow(InvariantError)
  })

  it('deve recusar a divisão em parcelas da repetição do tipo "Padrão" (RN-0060)', () => {
    const recurrence = Recurrence.create({ ownerId: new UniqueEntityID('owner-a'), type: RecurrenceType.Standard, installmentCount: null })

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
})
