import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { Money } from '@core/value-objects/money'
import { AccountNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/account-name-already-in-use-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { UpdateAccountUseCase } from '@domain/account/application/use-cases/update-account'
import { AccountGroup } from '@domain/account/enterprise/entities/account-group'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeAccountGroup } from '@tests/factories/make-account-group'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)

let accountsRepository: InMemoryAccountsRepository
let accountGroupsRepository: InMemoryAccountGroupsRepository
let defaultGroup: AccountGroup
let creditCardGroup: AccountGroup
let sut: UpdateAccountUseCase

describe('Editar conta', () => {
  beforeEach(async () => {
    accountsRepository = new InMemoryAccountsRepository()
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    defaultGroup = makeAccountGroup({ ownerId, name: 'Bancos' })
    creditCardGroup = makeAccountGroup({ ownerId, name: 'Cartões', type: AccountGroupType.CreditCard })
    sut = new UpdateAccountUseCase(accountsRepository, accountGroupsRepository)

    await accountGroupsRepository.create(defaultGroup)
    await accountGroupsRepository.create(creditCardGroup)
  })

  it('deve alterar nome, ícone, cor e saldo inicial da conta "Padrão" (RN-0018, RN-0180)', async () => {
    const account = makeAccount({ ownerId, groupId: defaultGroup.id })

    await accountsRepository.create(account)

    const result = await sut.execute({
      accountId: account.id.toString(),
      ownerId: OWNER_ID,
      name: 'Inter',
      icon: 'wallet',
      color: '#ff7a00',
      initialBalance: Money.fromCents(-1000),
    })

    expect(result.isRight()).toBe(true)
    expect(account.name).toBe('Inter')
    expect(account.icon).toBe('wallet')
    expect(account.color).toBe('#ff7a00')
    expect(account.initialBalance?.amountInCents).toBe(-1000)
  })

  it('deve manter o que não foi informado', async () => {
    const account = makeAccount({ ownerId, groupId: defaultGroup.id, name: 'Nubank', icon: 'bank', color: '#8a05be', initialBalance: Money.fromCents(500) })

    await accountsRepository.create(account)

    await sut.execute({ accountId: account.id.toString(), ownerId: OWNER_ID })

    expect(account.name).toBe('Nubank')
    expect(account.icon).toBe('bank')
    expect(account.color).toBe('#8a05be')
    expect(account.groupId).toBe(defaultGroup.id)
    expect(account.initialBalance?.amountInCents).toBe(500)
  })

  it('deve alterar só o dado de cartão informado (RN-0019, RN-0183)', async () => {
    const account = makeCreditCardAccount({ ownerId, groupId: creditCardGroup.id })

    await accountsRepository.create(account)

    await sut.execute({ accountId: account.id.toString(), ownerId: OWNER_ID, limit: Money.fromCents(900000) })

    expect(account.creditCardTerms?.limit.amountInCents).toBe(900000)
    expect(account.creditCardTerms?.closingDay).toBe(3)
    expect(account.creditCardTerms?.dueDay).toBe(10)
  })

  it('deve alterar os dias de fechamento e de vencimento para 31 e 1 (RN-0020)', async () => {
    const account = makeCreditCardAccount({ ownerId, groupId: creditCardGroup.id })

    await accountsRepository.create(account)

    await sut.execute({ accountId: account.id.toString(), ownerId: OWNER_ID, closingDay: 31, dueDay: 1 })

    expect(account.creditCardTerms?.closingDay).toBe(31)
    expect(account.creditCardTerms?.dueDay).toBe(1)
  })

  it.each([0, 32])('deve lançar InvariantError para o dia de fechamento %s (RN-0020)', async closingDay => {
    const account = makeCreditCardAccount({ ownerId, groupId: creditCardGroup.id })

    await accountsRepository.create(account)

    await expect(sut.execute({ accountId: account.id.toString(), ownerId: OWNER_ID, closingDay })).rejects.toThrow(InvariantError)
  })

  it('deve recusar o saldo inicial na conta de cartão (RN-0180)', async () => {
    const account = makeCreditCardAccount({ ownerId, groupId: creditCardGroup.id })

    await accountsRepository.create(account)

    const result = await sut.execute({ accountId: account.id.toString(), ownerId: OWNER_ID, initialBalance: Money.zero() })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    expect(account.initialBalance).toBeNull()
  })

  it('deve recusar o limite na conta "Padrão" (DA-0006)', async () => {
    const account = makeAccount({ ownerId, groupId: defaultGroup.id })

    await accountsRepository.create(account)

    const result = await sut.execute({ accountId: account.id.toString(), ownerId: OWNER_ID, limit: Money.fromCents(100) })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    expect(account.creditCardTerms).toBeNull()
  })

  it('deve mover a conta para outro grupo do mesmo tipo', async () => {
    const otherDefaultGroup = makeAccountGroup({ ownerId, name: 'Carteiras' })
    const account = makeAccount({ ownerId, groupId: defaultGroup.id })

    await accountGroupsRepository.create(otherDefaultGroup)
    await accountsRepository.create(account)

    const result = await sut.execute({ accountId: account.id.toString(), ownerId: OWNER_ID, groupId: otherDefaultGroup.id.toString() })

    expect(result.isRight()).toBe(true)
    expect(account.groupId.toString()).toBe(otherDefaultGroup.id.toString())
  })

  it('deve recusar mover a conta para grupo de outro tipo, sem alterá-la (DA-0007)', async () => {
    const account = makeAccount({ ownerId, groupId: defaultGroup.id, name: 'Nubank' })

    await accountsRepository.create(account)

    const result = await sut.execute({ accountId: account.id.toString(), ownerId: OWNER_ID, groupId: creditCardGroup.id.toString(), name: 'Inter' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(IncompatibleAccountGroupTypeError)
    expect(account.groupId).toBe(defaultGroup.id)
    expect(account.name).toBe('Nubank')
  })

  it('deve responder como inexistente o grupo de destino de outro usuário (RN-0010, RN-0011)', async () => {
    const otherGroup = makeAccountGroup({ ownerId: new UniqueEntityID('owner-b') })
    const account = makeAccount({ ownerId, groupId: defaultGroup.id })

    await accountGroupsRepository.create(otherGroup)
    await accountsRepository.create(account)

    const result = await sut.execute({ accountId: account.id.toString(), ownerId: OWNER_ID, groupId: otherGroup.id.toString() })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(account.groupId).toBe(defaultGroup.id)
  })

  it('deve responder ResourceNotFoundError quando o grupo de destino não existe', async () => {
    const account = makeAccount({ ownerId, groupId: defaultGroup.id })

    await accountsRepository.create(account)

    const result = await sut.execute({ accountId: account.id.toString(), ownerId: OWNER_ID, groupId: new UniqueEntityID().toString() })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve manter o próprio nome quando só troca a capitalização (RN-0137)', async () => {
    const account = makeAccount({ ownerId, name: 'nubank' })

    await accountsRepository.create(account)

    const result = await sut.execute({ accountId: account.id.toString(), ownerId: OWNER_ID, name: 'Nubank' })

    expect(result.isRight()).toBe(true)
    expect(account.name).toBe('Nubank')
  })

  it('deve recusar o nome de outra conta do usuário, sem distinguir maiúsculas (RN-0137)', async () => {
    const account = makeAccount({ ownerId, name: 'Inter' })

    await accountsRepository.create(makeAccount({ ownerId, name: 'Nubank' }))
    await accountsRepository.create(account)

    const result = await sut.execute({ accountId: account.id.toString(), ownerId: OWNER_ID, name: 'NUBANK' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(AccountNameAlreadyInUseError)
    expect(account.name).toBe('Inter')
  })

  it('deve responder ResourceNotFoundError quando a conta não existe', async () => {
    const result = await sut.execute({ accountId: new UniqueEntityID().toString(), ownerId: OWNER_ID, name: 'Outra' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder como inexistente a conta de outro usuário, sem alterá-la (RN-0010, RN-0011)', async () => {
    const account = makeAccount({ ownerId: new UniqueEntityID('owner-b'), name: 'Alheia' })

    await accountsRepository.create(account)

    const result = await sut.execute({ accountId: account.id.toString(), ownerId: OWNER_ID, name: 'Minha' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    expect(account.name).toBe('Alheia')
  })
})
