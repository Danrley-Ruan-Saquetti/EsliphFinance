import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { Money } from '@core/value-objects/money'
import { CreateAccountUseCase } from '@domain/account/application/use-cases/create-account'
import { AccountNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/account-name-already-in-use-error'
import { CreditCardTermsRequiredError } from '@domain/account/application/use-cases/errors/credit-card-terms-required-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { AccountGroup } from '@domain/account/enterprise/entities/account-group'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { makeAccount } from '@tests/factories/make-account'
import { makeAccountGroup } from '@tests/factories/make-account-group'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)
const limit = Money.fromCents(500000)

let accountsRepository: InMemoryAccountsRepository
let accountGroupsRepository: InMemoryAccountGroupsRepository
let defaultGroup: AccountGroup
let creditCardGroup: AccountGroup
let sut: CreateAccountUseCase

describe('Cadastrar conta', () => {
  beforeEach(async () => {
    accountsRepository = new InMemoryAccountsRepository()
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    defaultGroup = makeAccountGroup({ ownerId, name: 'Bancos' })
    creditCardGroup = makeAccountGroup({ ownerId, name: 'Cartões', type: AccountGroupType.CreditCard })
    sut = new CreateAccountUseCase(accountsRepository, accountGroupsRepository)

    await accountGroupsRepository.create(defaultGroup)
    await accountGroupsRepository.create(creditCardGroup)
  })

  function baseRequest(groupId: string) {
    return { ownerId: OWNER_ID, groupId, name: 'Nubank', icon: 'bank', color: '#8a05be' }
  }

  it('deve cadastrar a conta "Padrão" com nome, grupo, ícone, cor e saldo inicial em centavos (RN-0018, RN-0180, RNF-0004)', async () => {
    const result = await sut.execute({ ...baseRequest(defaultGroup.id.toString()), initialBalance: Money.fromCents(123456) })

    expect(result.isRight()).toBe(true)
    expect(accountsRepository.items).toHaveLength(1)
    expect(accountsRepository.items[0].name).toBe('Nubank')
    expect(accountsRepository.items[0].icon).toBe('bank')
    expect(accountsRepository.items[0].color).toBe('#8a05be')
    expect(accountsRepository.items[0].groupId.toString()).toBe(defaultGroup.id.toString())
    expect(accountsRepository.items[0].ownerId.toString()).toBe(OWNER_ID)
    expect(accountsRepository.items[0].initialBalance?.amountInCents).toBe(123456)
  })

  it('deve usar o saldo inicial 0 quando omitido na conta "Padrão" (RN-0180)', async () => {
    await sut.execute(baseRequest(defaultGroup.id.toString()))

    expect(accountsRepository.items[0].initialBalance?.amountInCents).toBe(0)
  })

  it('deve cadastrar a conta de cartão com limite, dia de fechamento e dia de vencimento, sem saldo (RN-0019, RN-0022)', async () => {
    const result = await sut.execute({ ...baseRequest(creditCardGroup.id.toString()), limit, closingDay: 3, dueDay: 10 })

    expect(result.isRight()).toBe(true)
    expect(accountsRepository.items[0].initialBalance).toBeNull()
    expect(accountsRepository.items[0].creditCardTerms?.limit.amountInCents).toBe(500000)
    expect(accountsRepository.items[0].creditCardTerms?.closingDay).toBe(3)
    expect(accountsRepository.items[0].creditCardTerms?.dueDay).toBe(10)
  })

  it.each([
    ['o limite', { closingDay: 3, dueDay: 10 }],
    ['o dia de fechamento', { limit, dueDay: 10 }],
    ['o dia de vencimento', { limit, closingDay: 3 }],
  ])('deve recusar a conta de cartão sem %s (RN-0019)', async (_, terms) => {
    const result = await sut.execute({ ...baseRequest(creditCardGroup.id.toString()), ...terms })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(CreditCardTermsRequiredError)
    expect(accountsRepository.items).toHaveLength(0)
  })

  it('deve recusar o saldo inicial na conta de cartão (RN-0180)', async () => {
    const result = await sut.execute({ ...baseRequest(creditCardGroup.id.toString()), limit, closingDay: 3, dueDay: 10, initialBalance: Money.zero() })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    expect(accountsRepository.items).toHaveLength(0)
  })

  it.each([
    ['o limite', { limit }],
    ['o dia de fechamento', { closingDay: 3 }],
    ['o dia de vencimento', { dueDay: 10 }],
  ])('deve recusar %s na conta "Padrão" (DA-0006)', async (_, terms) => {
    const result = await sut.execute({ ...baseRequest(defaultGroup.id.toString()), ...terms })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
  })

  it.each([
    [1, 31],
    [31, 1],
  ])('deve aceitar o fechamento no dia %s e o vencimento no dia %s (RN-0020)', async (closingDay, dueDay) => {
    const result = await sut.execute({ ...baseRequest(creditCardGroup.id.toString()), limit, closingDay, dueDay })

    expect(result.isRight()).toBe(true)
  })

  it.each([
    [0, 10],
    [32, 10],
    [3, 0],
    [3, 32],
  ])('deve lançar InvariantError para o fechamento no dia %s e o vencimento no dia %s (RN-0020)', async (closingDay, dueDay) => {
    const request = { ...baseRequest(creditCardGroup.id.toString()), limit, closingDay, dueDay }

    await expect(sut.execute(request)).rejects.toThrow(InvariantError)
  })

  it('deve lançar InvariantError para o limite zero (RN-0183)', async () => {
    const request = { ...baseRequest(creditCardGroup.id.toString()), limit: Money.zero(), closingDay: 3, dueDay: 10 }

    await expect(sut.execute(request)).rejects.toThrow(InvariantError)
  })

  it('deve recusar o nome já usado por outra conta do usuário, sem distinguir maiúsculas (RN-0137)', async () => {
    await accountsRepository.create(makeAccount({ ownerId, name: 'Nubank' }))

    const result = await sut.execute({ ...baseRequest(defaultGroup.id.toString()), name: 'NUBANK' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(AccountNameAlreadyInUseError)
    expect(accountsRepository.items).toHaveLength(1)
  })

  it('deve aceitar o nome usado por conta de outro usuário (RN-0137)', async () => {
    await accountsRepository.create(makeAccount({ ownerId: new UniqueEntityID('owner-b'), name: 'Nubank' }))

    const result = await sut.execute(baseRequest(defaultGroup.id.toString()))

    expect(result.isRight()).toBe(true)
  })

  it('deve responder ResourceNotFoundError quando o grupo não existe', async () => {
    const result = await sut.execute(baseRequest(new UniqueEntityID().toString()))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder como inexistente o grupo de outro usuário (RN-0010, RN-0011)', async () => {
    const otherGroup = makeAccountGroup({ ownerId: new UniqueEntityID('owner-b') })

    await accountGroupsRepository.create(otherGroup)

    const result = await sut.execute(baseRequest(otherGroup.id.toString()))

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(accountsRepository.items).toHaveLength(0)
  })

  it('deve lançar InvariantError quando o nome é vazio (RN-0018)', async () => {
    await expect(sut.execute({ ...baseRequest(defaultGroup.id.toString()), name: ' ' })).rejects.toThrow(InvariantError)
  })
})
