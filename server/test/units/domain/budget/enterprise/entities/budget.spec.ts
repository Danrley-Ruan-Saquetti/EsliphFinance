import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Budget } from '@domain/budget/enterprise/entities/budget'

const ownerId = new UniqueEntityID('owner-a')
const categoryId = new UniqueEntityID('category-1')

function createBudget(startMonth: string, amountInCents = 80000): Budget {
  return Budget.create({ ownerId, categoryId, startMonth: LocalDate.parse(startMonth), initialLimitAmount: Money.fromCents(amountInCents) })
}

function limitIn(budget: Budget, month: string): number {
  return budget.limitAmountIn(LocalDate.parse(month)).amountInCents
}

describe('Budget', () => {
  it('deve guardar a categoria, o mês de início e o valor limite (RN-0069)', () => {
    const budget = createBudget('2026-03-01')

    expect(budget.categoryId.toString()).toBe('category-1')
    expect(budget.startMonth.toString()).toBe('2026-03-01')
    expect(budget.initialLimitAmount.amountInCents).toBe(80000)
    expect(budget.createdAt).toBeInstanceOf(Date)
  })

  it('deve reduzir o mês de início ao primeiro dia do mês do calendário (RN-0119)', () => {
    const budget = createBudget('2026-03-17')

    expect(budget.startMonth.toString()).toBe('2026-03-01')

    budget.changeStartMonth(LocalDate.parse('2026-05-31'))

    expect(budget.startMonth.toString()).toBe('2026-05-01')
  })

  it('deve aceitar o valor limite de um centavo', () => {
    expect(createBudget('2026-03-01', 1).initialLimitAmount.amountInCents).toBe(1)
  })

  it.each([0, -1])('deve lançar InvariantError quando o valor limite é %i', amountInCents => {
    expect(() => createBudget('2026-03-01', amountInCents)).toThrow(InvariantError)
  })

  it.each(['2026-03-01', '2026-03-31', '2026-04-01', '2027-01-15'])('deve valer em %s quando o mês de início é março de 2026 (RN-0119, RN-0120)', date => {
    expect(createBudget('2026-03-01').isInEffectIn(LocalDate.parse(date))).toBe(true)
  })

  it.each(['2026-02-28', '2025-12-01'])('não deve valer em %s quando o mês de início é março de 2026 (RN-0119, RN-0120)', date => {
    expect(createBudget('2026-03-01').isInEffectIn(LocalDate.parse(date))).toBe(false)
  })

  it('deve reconhecer só o próprio dono (RN-0010)', () => {
    const budget = createBudget('2026-03-01')

    expect(budget.isOwnedBy('owner-a')).toBe(true)
    expect(budget.isOwnedBy('owner-b')).toBe(false)
  })

  it('deve devolver a data reduzida ao mês, ou o mês de início quando ela é anterior a ele (RN-0119, RN-0120)', () => {
    const budget = createBudget('2026-03-01')

    expect(budget.firstMonthInEffectFrom(LocalDate.parse('2026-06-15')).toString()).toBe('2026-06-01')
    expect(budget.firstMonthInEffectFrom(LocalDate.parse('2026-02-28')).toString()).toBe('2026-03-01')
  })

  describe('valor limite do mês', () => {
    it('deve valer o do cadastro enquanto não houver alteração (RN-0069, RN-0120)', () => {
      const budget = createBudget('2026-03-01')

      expect(limitIn(budget, '2026-03-01')).toBe(80000)
      expect(limitIn(budget, '2030-12-31')).toBe(80000)
    })

    it('deve lançar InvariantError no mês anterior ao de início (RN-0120)', () => {
      expect(() => limitIn(createBudget('2026-03-01'), '2026-02-28')).toThrow(InvariantError)
    })

    it('deve valer a alteração geral do mês dela em diante e preservar os anteriores (RN-0121)', () => {
      const budget = createBudget('2026-03-01')

      budget.changeLimitAmountFrom(LocalDate.parse('2026-06-15'), Money.fromCents(50000))
      budget.changeLimitAmountFrom(LocalDate.parse('2026-08-31'), Money.fromCents(60000))

      expect(limitIn(budget, '2026-05-31')).toBe(80000)
      expect(limitIn(budget, '2026-06-01')).toBe(50000)
      expect(limitIn(budget, '2026-07-31')).toBe(50000)
      expect(limitIn(budget, '2026-08-01')).toBe(60000)
      expect(limitIn(budget, '2027-01-01')).toBe(60000)
    })

    it('deve escolher a alteração mais recente qualquer que seja a ordem em que foram carregadas (RN-0121)', () => {
      const budget = Budget.create({
        ownerId,
        categoryId,
        startMonth: LocalDate.parse('2026-03-01'),
        initialLimitAmount: Money.fromCents(80000),
        limitChanges: [
          { month: LocalDate.parse('2026-08-01'), amount: Money.fromCents(60000) },
          { month: LocalDate.parse('2026-06-01'), amount: Money.fromCents(50000) },
        ],
      })

      expect(limitIn(budget, '2026-07-01')).toBe(50000)
      expect(limitIn(budget, '2026-09-01')).toBe(60000)
    })

    it('deve substituir a alteração geral do mesmo mês (RN-0121)', () => {
      const budget = createBudget('2026-03-01')

      budget.changeLimitAmountFrom(LocalDate.parse('2026-06-01'), Money.fromCents(50000))
      budget.changeLimitAmountFrom(LocalDate.parse('2026-06-30'), Money.fromCents(70000))

      expect(budget.limitChanges).toHaveLength(1)
      expect(limitIn(budget, '2026-06-01')).toBe(70000)
    })

    it('deve prevalecer sobre a alteração de um mês posterior, gravada antes de o fuso do usuário recuar o mês corrente (RN-0121)', () => {
      const budget = createBudget('2026-03-01')

      budget.changeLimitAmountFrom(LocalDate.parse('2026-07-01'), Money.fromCents(50000))
      budget.changeLimitAmountFrom(LocalDate.parse('2026-06-30'), Money.fromCents(70000))

      expect(limitIn(budget, '2026-06-01')).toBe(70000)
      expect(limitIn(budget, '2026-07-01')).toBe(70000)
    })

    it('deve valer a alteração feita antes do mês de início desde o começo do orçamento (RN-0120, RN-0121)', () => {
      const budget = createBudget('2026-09-01')

      budget.changeLimitAmountFrom(LocalDate.parse('2026-06-15'), Money.fromCents(50000))

      expect(limitIn(budget, '2026-09-01')).toBe(50000)
    })

    it('deve alterar só o mês específico (RN-0122)', () => {
      const budget = createBudget('2026-03-01')

      budget.changeLimitAmountOnlyIn(LocalDate.parse('2026-12-25'), Money.fromCents(120000))

      expect(limitIn(budget, '2026-11-30')).toBe(80000)
      expect(limitIn(budget, '2026-12-01')).toBe(120000)
      expect(limitIn(budget, '2027-01-01')).toBe(80000)

      expect(budget.hasSpecificLimitIn(LocalDate.parse('2026-12-31'))).toBe(true)
      expect(budget.hasSpecificLimitIn(LocalDate.parse('2026-11-01'))).toBe(false)
    })

    it('deve substituir o valor do mesmo mês específico e manter o dos outros (RN-0122)', () => {
      const budget = createBudget('2026-03-01')

      budget.changeLimitAmountOnlyIn(LocalDate.parse('2026-11-01'), Money.fromCents(90000))
      budget.changeLimitAmountOnlyIn(LocalDate.parse('2026-12-01'), Money.fromCents(120000))
      budget.changeLimitAmountOnlyIn(LocalDate.parse('2026-12-01'), Money.fromCents(150000))

      expect(budget.specificLimits).toHaveLength(2)
      expect(limitIn(budget, '2026-11-01')).toBe(90000)
      expect(limitIn(budget, '2026-12-01')).toBe(150000)
    })

    it.each(['2026-06-01', '2026-12-01'])('não deve sobrescrever o valor específico de %s na alteração geral de junho (RN-0219)', month => {
      const budget = createBudget('2026-03-01')

      budget.changeLimitAmountOnlyIn(LocalDate.parse(month), Money.fromCents(120000))
      budget.changeLimitAmountFrom(LocalDate.parse('2026-06-15'), Money.fromCents(50000))

      expect(limitIn(budget, month)).toBe(120000)
      expect(limitIn(budget, '2026-07-01')).toBe(50000)
    })

    it('deve lançar InvariantError quando o mês específico é anterior ao de início (RN-0120)', () => {
      const budget = createBudget('2026-03-01')

      expect(() => budget.changeLimitAmountOnlyIn(LocalDate.parse('2026-02-28'), Money.fromCents(1))).toThrow(InvariantError)
    })

    it.each([0, -1])('deve lançar InvariantError e não alterar nada quando o valor limite novo é %i', amountInCents => {
      const budget = createBudget('2026-03-01')
      const june = LocalDate.parse('2026-06-01')
      const amount = Money.fromCents(amountInCents)

      expect(() => budget.changeLimitAmountFrom(june, amount)).toThrow(InvariantError)
      expect(() => budget.changeLimitAmountOnlyIn(june, amount)).toThrow(InvariantError)

      expect(limitIn(budget, '2026-06-01')).toBe(80000)
    })
  })
})
