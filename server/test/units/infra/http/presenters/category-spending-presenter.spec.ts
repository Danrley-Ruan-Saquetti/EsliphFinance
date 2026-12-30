import { describe, expect, it } from 'vitest'

import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { CategoryPresenter } from '@infra/http/presenters/category-presenter'
import { CategorySpendingPresenter } from '@infra/http/presenters/category-spending-presenter'
import { makeCategory } from '@tests/factories/make-category'

describe('CategorySpendingPresenter', () => {
  it('deve expor o mês sem o dia e os gastos de cada categoria, detalhados por subcategoria (RN-0143, RN-0211, RNF-0004)', () => {
    const category = makeCategory({ name: 'Alimentação' })
    const subcategory = makeCategory({ name: 'Restaurantes', parentId: category.id })

    const body = CategorySpendingPresenter.toHTTP({
      month: LocalDate.parse('2026-12-01'),
      categories: [
        {
          category,
          settled: Money.fromCents(5000),
          planned: Money.fromCents(700),
          subcategories: [{ category: subcategory, settled: Money.fromCents(-100), planned: Money.zero() }],
        },
      ],
    })

    expect(body).toEqual({
      month: '2026-12',
      categories: [
        {
          category: CategoryPresenter.toHTTP(category),
          settled: { amountInCents: 5000, formatted: '50.00' },
          planned: { amountInCents: 700, formatted: '7.00' },
          subcategories: [
            {
              category: CategoryPresenter.toHTTP(subcategory),
              settled: { amountInCents: -100, formatted: '-1.00' },
              planned: { amountInCents: 0, formatted: '0.00' },
            },
          ],
        },
      ],
    })
  })
})
