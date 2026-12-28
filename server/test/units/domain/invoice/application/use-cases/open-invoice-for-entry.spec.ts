import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { openInvoiceForEntry } from '@domain/invoice/application/use-cases/open-invoice-for-entry'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'

const date = LocalDate.parse('2026-12-04')

let accountsRepository: InMemoryAccountsRepository
let invoicesRepository: InMemoryInvoicesRepository

describe('Abrir a fatura do lançamento', () => {
  beforeEach(() => {
    accountsRepository = new InMemoryAccountsRepository()
    invoicesRepository = new InMemoryInvoicesRepository()
  })

  it('deve abrir a Fatura da Conta de cartão uma única vez para a mesma data (RN-0053)', async () => {
    await accountsRepository.create(makeCreditCardAccount({}, new UniqueEntityID('credit-card')))

    await openInvoiceForEntry(accountsRepository, invoicesRepository, 'credit-card', date)
    await openInvoiceForEntry(accountsRepository, invoicesRepository, 'credit-card', date)

    expect(invoicesRepository.items).toHaveLength(1)
    expect(invoicesRepository.items[0].period.contains(date)).toBe(true)
  })

  it('não deve abrir Fatura para a Conta de grupo "Padrão" (RN-0052)', async () => {
    await accountsRepository.create(makeAccount({}, new UniqueEntityID('default-account')))

    await openInvoiceForEntry(accountsRepository, invoicesRepository, 'default-account', date)

    expect(invoicesRepository.items).toHaveLength(0)
  })

  it('não deve abrir Fatura quando a Conta não existe', async () => {
    await openInvoiceForEntry(accountsRepository, invoicesRepository, 'missing-account', date)

    expect(invoicesRepository.items).toHaveLength(0)
  })
})
