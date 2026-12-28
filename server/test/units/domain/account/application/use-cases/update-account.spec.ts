import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TimeZone } from '@core/value-objects/time-zone'
import { AccountNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/account-name-already-in-use-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { UpdateAccountUseCase } from '@domain/account/application/use-cases/update-account'
import { AccountGroup } from '@domain/account/enterprise/entities/account-group'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'
import { CreditCardTerms } from '@domain/account/enterprise/value-objects/credit-card-terms'
import { InvoicePeriod } from '@domain/invoice/enterprise/value-objects/invoice-period'
import { InMemoryAccountGroupsRepository } from '@infra/database/in-memory/in-memory-account-groups-repository'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { InMemoryInvoicePaymentsRepository } from '@infra/database/in-memory/in-memory-invoice-payments-repository'
import { InMemoryInvoicesRepository } from '@infra/database/in-memory/in-memory-invoices-repository'
import { InMemoryTransactionsRepository } from '@infra/database/in-memory/in-memory-transactions-repository'
import { InMemoryUsersRepository } from '@infra/database/in-memory/in-memory-users-repository'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'
import { makeAccountGroup } from '@tests/factories/make-account-group'
import { makeInvoice } from '@tests/factories/make-invoice'
import { makeTransaction } from '@tests/factories/make-transaction'
import { makeUser } from '@tests/factories/make-user'
import { FakeClock } from '@tests/fakes/fake-clock'
import { RecordingUnitOfWork } from '@tests/fakes/recording-unit-of-work'

const OWNER_ID = 'owner-a'
const ownerId = new UniqueEntityID(OWNER_ID)

let accountsRepository: InMemoryAccountsRepository
let accountGroupsRepository: InMemoryAccountGroupsRepository
let invoicesRepository: InMemoryInvoicesRepository
let invoicePaymentsRepository: InMemoryInvoicePaymentsRepository
let transactionsRepository: InMemoryTransactionsRepository
let usersRepository: InMemoryUsersRepository
let clock: FakeClock
let unitOfWork: RecordingUnitOfWork
let defaultGroup: AccountGroup
let creditCardGroup: AccountGroup
let sut: UpdateAccountUseCase

describe('Editar conta', () => {
  beforeEach(async () => {
    accountsRepository = new InMemoryAccountsRepository()
    accountGroupsRepository = new InMemoryAccountGroupsRepository()
    defaultGroup = makeAccountGroup({ ownerId, name: 'Bancos' })
    creditCardGroup = makeAccountGroup({ ownerId, name: 'Cartões', type: AccountGroupType.CreditCard })
    invoicesRepository = new InMemoryInvoicesRepository()
    invoicePaymentsRepository = new InMemoryInvoicePaymentsRepository(invoicesRepository)
    transactionsRepository = new InMemoryTransactionsRepository()
    usersRepository = new InMemoryUsersRepository()
    clock = new FakeClock(new Date('2026-12-28T15:00:00Z'))
    unitOfWork = new RecordingUnitOfWork()
    sut = new UpdateAccountUseCase(
      accountsRepository,
      accountGroupsRepository,
      usersRepository,
      clock,
      invoicesRepository,
      transactionsRepository,
      unitOfWork,
      invoicePaymentsRepository,
    )

    await usersRepository.create(makeUser({ timeZone: TimeZone.create('America/Sao_Paulo') }, ownerId))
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

  it('deve recusar o limite na conta "Padrão" (RN-0185)', async () => {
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

  it('deve recusar mover a conta para grupo de outro tipo, sem alterá-la (RN-0186)', async () => {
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

  describe('alteração do dia de fechamento e do dia de vencimento', () => {
    const cardId = new UniqueEntityID('card-1')

    beforeEach(async () => {
      const creditCardTerms = CreditCardTerms.create({ limit: Money.fromCents(500000), closingDay: 10, dueDay: 15 })

      await accountsRepository.create(makeCreditCardAccount({ ownerId, groupId: creditCardGroup.id, creditCardTerms }, cardId))
    })

    async function storeInvoice(start: string, closingDate: string, dueDate: string, accountId = cardId): Promise<void> {
      const period = InvoicePeriod.create({ start: LocalDate.parse(start), closingDate: LocalDate.parse(closingDate) })

      await invoicesRepository.create(makeInvoice({ ownerId, accountId, period, dueDate: LocalDate.parse(dueDate) }))
    }

    async function storePurchases(...dates: string[]): Promise<void> {
      for (const date of dates) {
        await transactionsRepository.create(makeTransaction({ ownerId, accountId: cardId, date: LocalDate.parse(date) }))
      }
    }

    function storedInvoices(accountId = cardId): string[][] {
      return invoicesRepository.items
        .filter(invoice => invoice.accountId.equals(accountId))
        .map(({ period, dueDate }) => [period.start.toString(), period.closingDate.toString(), dueDate.toString()])
        .sort()
    }

    function update(fields: { closingDay?: number; dueDay?: number; limit?: Money }) {
      return sut.execute({ accountId: 'card-1', ownerId: OWNER_ID, ...fields })
    }

    it('deve refazer as Faturas seguintes à "Aberta" com o novo dia de fechamento, preservando a "Aberta" e a fechada (RN-0053, RN-0182, RN-0213)', async () => {
      await storeInvoice('2026-11-11', '2026-12-10', '2026-12-15')
      await storeInvoice('2026-12-11', '2027-01-10', '2027-01-15')
      await storeInvoice('2027-01-11', '2027-02-10', '2027-02-15')
      await storeInvoice('2027-02-11', '2027-03-10', '2027-03-15')
      await storePurchases('2026-12-01', '2026-12-28', '2027-01-15', '2027-01-28', '2027-02-28')

      const result = await update({ closingDay: 20 })

      expect(result.isRight()).toBe(true)
      expect(storedInvoices()).toEqual([
        ['2026-11-11', '2026-12-10', '2026-12-15'],
        ['2026-12-11', '2027-01-10', '2027-01-15'],
        ['2027-01-11', '2027-01-20', '2027-02-15'],
        ['2027-01-21', '2027-02-20', '2027-03-15'],
        ['2027-02-21', '2027-03-20', '2027-04-15'],
      ])
    })

    it('deve alongar a Fatura seguinte quando o novo dia de fechamento é anterior (RN-0182, RN-0213)', async () => {
      await storeInvoice('2026-12-11', '2027-01-10', '2027-01-15')
      await storeInvoice('2027-01-11', '2027-02-10', '2027-02-15')
      await storePurchases('2026-12-28', '2027-01-28')

      await update({ closingDay: 5 })

      expect(storedInvoices()).toEqual([
        ['2026-12-11', '2027-01-10', '2027-01-15'],
        ['2027-01-11', '2027-02-05', '2027-02-15'],
      ])
    })

    it('deve mudar o vencimento só das Faturas seguintes à "Aberta" (RN-0181, RN-0182)', async () => {
      await storeInvoice('2026-11-11', '2026-12-10', '2026-12-15')
      await storeInvoice('2026-12-11', '2027-01-10', '2027-01-15')
      await storeInvoice('2027-01-11', '2027-02-10', '2027-02-15')
      await storePurchases('2026-12-01', '2026-12-28', '2027-01-28')

      await update({ dueDay: 25 })

      expect(storedInvoices()).toEqual([
        ['2026-11-11', '2026-12-10', '2026-12-15'],
        ['2026-12-11', '2027-01-10', '2027-01-15'],
        ['2027-01-11', '2027-02-10', '2027-02-25'],
      ])
    })

    it('deve fixar a "Aberta" ainda não gravada com os dias anteriores à alteração (RN-0182)', async () => {
      await storeInvoice('2027-01-11', '2027-02-10', '2027-02-15')
      await storePurchases('2027-01-28')

      await update({ closingDay: 20, dueDay: 27 })

      expect(storedInvoices()).toEqual([
        ['2026-12-11', '2027-01-10', '2027-01-15'],
        ['2027-01-21', '2027-02-20', '2027-02-27'],
      ])
    })

    it('deve escolher a "Aberta" pela data atual no fuso do usuário (RN-0090, RN-0129)', async () => {
      clock.setNow(new Date('2027-01-11T01:00:00Z'))

      await update({ closingDay: 20 })

      expect(storedInvoices()).toEqual([['2026-12-11', '2027-01-10', '2027-01-15']])
    })

    it.each([{ limit: Money.fromCents(900000) }, { closingDay: 10, dueDay: 15 }])('não deve mexer nas Faturas quando os dias não mudam (RN-0182)', async fields => {
      await storeInvoice('2027-01-11', '2027-02-10', '2027-02-15')

      await update(fields)

      expect(storedInvoices()).toEqual([['2027-01-11', '2027-02-10', '2027-02-15']])
    })

    it('não deve mexer nas Faturas de outra Conta (RN-0182)', async () => {
      const otherCardId = new UniqueEntityID('card-2')

      await storeInvoice('2027-01-11', '2027-02-10', '2027-02-15', otherCardId)

      await update({ closingDay: 20 })

      expect(storedInvoices(otherCardId)).toEqual([['2027-01-11', '2027-02-10', '2027-02-15']])
    })

    it('não deve mexer nas Faturas quando a Conta é de outro usuário (RN-0010, RN-0011)', async () => {
      await storeInvoice('2027-01-11', '2027-02-10', '2027-02-15')

      const result = await sut.execute({ accountId: 'card-1', ownerId: 'owner-b', closingDay: 20 })

      expect(result.isLeft()).toBe(true)
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
      expect(storedInvoices()).toEqual([['2027-01-11', '2027-02-10', '2027-02-15']])
    })

    it('deve gravar a Conta e as Faturas numa única UnitOfWork (RNF-0008)', async () => {
      await update({ closingDay: 20 })

      expect(unitOfWork.runs).toBe(1)
    })

    it('deve responder ResourceNotFoundError quando o usuário foi excluído', async () => {
      const deletedOwnerId = new UniqueEntityID('deleted-owner')

      await accountsRepository.create(makeCreditCardAccount({ ownerId: deletedOwnerId }, new UniqueEntityID('card-3')))

      const result = await sut.execute({ accountId: 'card-3', ownerId: 'deleted-owner', closingDay: 20 })

      expect(result.isLeft()).toBe(true)
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    })
  })
})
