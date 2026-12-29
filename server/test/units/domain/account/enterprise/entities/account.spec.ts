import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Money } from '@core/value-objects/money'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'
import { CreditCardTerms } from '@domain/account/enterprise/value-objects/credit-card-terms'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'

const creditCardTerms = CreditCardTerms.create({ limit: Money.fromCents(100000), closingDay: 3, dueDay: 10 })

describe('Account', () => {
  it('deve criar a conta "Padrão" com saldo inicial e sem dados de cartão (RN-0018, RN-0180)', () => {
    const account = makeAccount({ initialBalance: Money.fromCents(1500) })

    expect(account.initialBalance?.amountInCents).toBe(1500)
    expect(account.creditCardTerms).toBeNull()
    expect(account.groupType).toBe(AccountGroupType.Default)
  })

  it('deve criar a conta de cartão sem saldo inicial (RN-0019, RN-0022)', () => {
    const account = makeCreditCardAccount()

    expect(account.initialBalance).toBeNull()
    expect(account.creditCardTerms?.closingDay).toBe(3)
    expect(account.groupType).toBe(AccountGroupType.CreditCard)
  })

  it('deve preencher a data de criação quando omitida', () => {
    const account = makeAccount()

    expect(account.createdAt).toBeInstanceOf(Date)
  })

  it.each([
    ['o nome', { name: ' ' }],
    ['o ícone', { icon: '' }],
    ['a cor', { color: '  ' }],
  ])('deve lançar InvariantError quando %s é vazio (RN-0018)', (_, override) => {
    expect(() => makeAccount(override)).toThrow(InvariantError)
  })

  it('deve lançar InvariantError quando tem saldo inicial e dados de cartão ao mesmo tempo (RN-0022)', () => {
    expect(() => makeAccount({ initialBalance: Money.zero(), creditCardTerms })).toThrow(InvariantError)
  })

  it('deve lançar InvariantError quando não tem saldo inicial nem dados de cartão', () => {
    expect(() => makeAccount({ initialBalance: null, creditCardTerms: null })).toThrow(InvariantError)
  })

  it('deve responder se pertence ao usuário (RN-0010)', () => {
    const account = makeAccount({ ownerId: new UniqueEntityID('owner-a') })

    expect(account.isOwnedBy('owner-a')).toBe(true)
    expect(account.isOwnedBy('owner-b')).toBe(false)
  })

  it('deve alterar nome, ícone, cor e grupo', () => {
    const account = makeAccount()
    const groupId = new UniqueEntityID('group-2')

    account.rename('Inter')
    account.changeIcon('wallet')
    account.changeColor('#ff7a00')
    account.moveTo(groupId)

    expect(account.name).toBe('Inter')
    expect(account.icon).toBe('wallet')
    expect(account.color).toBe('#ff7a00')
    expect(account.groupId).toBe(groupId)
  })

  it.each([
    ['rename', (account: ReturnType<typeof makeAccount>) => account.rename(' ')],
    ['changeIcon', (account: ReturnType<typeof makeAccount>) => account.changeIcon(' ')],
    ['changeColor', (account: ReturnType<typeof makeAccount>) => account.changeColor(' ')],
  ])('deve lançar InvariantError em %s com valor vazio (RN-0018)', (_, change) => {
    const account = makeAccount()

    expect(() => change(account)).toThrow(InvariantError)
  })

  it('deve alterar o saldo inicial da conta "Padrão" (RN-0180)', () => {
    const account = makeAccount()

    account.changeInitialBalance(Money.fromCents(-2500))

    expect(account.initialBalance?.amountInCents).toBe(-2500)
  })

  it('deve lançar InvariantError ao alterar o saldo inicial da conta de cartão (RN-0180, RN-0022)', () => {
    const account = makeCreditCardAccount()

    expect(() => account.changeInitialBalance(Money.fromCents(100))).toThrow(InvariantError)
  })

  it('deve alterar os dados da conta de cartão (RN-0019)', () => {
    const account = makeCreditCardAccount()

    account.changeCreditCardTerms(creditCardTerms)

    expect(account.creditCardTerms).toBe(creditCardTerms)
  })

  it('deve lançar InvariantError ao alterar os dados de cartão da conta "Padrão" (RN-0185)', () => {
    const account = makeAccount()

    expect(() => account.changeCreditCardTerms(creditCardTerms)).toThrow(InvariantError)
  })

  it('deve nascer não arquivada', () => {
    const account = makeAccount()

    expect(account.isArchived()).toBe(false)
    expect(account.archivedAt).toBeUndefined()
  })

  it('deve manter o instante original ao arquivar de novo (RN-0025)', () => {
    const archivedAt = new Date('2026-12-01T12:00:00Z')
    const account = makeAccount()

    account.archive(archivedAt)
    account.archive(new Date('2026-12-28T12:00:00Z'))

    expect(account.isArchived()).toBe(true)
    expect(account.archivedAt).toEqual(archivedAt)
  })

  it('deve deixar de estar arquivada ao desarquivar (RN-0106)', () => {
    const account = makeAccount({ archivedAt: new Date('2026-12-01T12:00:00Z') })

    account.unarchive()

    expect(account.isArchived()).toBe(false)
  })
})
