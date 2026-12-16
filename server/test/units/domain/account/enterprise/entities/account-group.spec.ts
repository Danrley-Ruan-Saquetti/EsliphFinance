import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { AccountGroup } from '@domain/account/enterprise/entities/account-group'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'

describe('AccountGroup', () => {
  it('deve nascer do tipo "Padrão" quando nenhum tipo é informado (RN-0016)', () => {
    const accountGroup = AccountGroup.create({ ownerId: new UniqueEntityID(), name: 'Bancos' })

    expect(accountGroup.type).toBe(AccountGroupType.Default)
  })

  it('deve manter o tipo "Cartão de Crédito" quando informado (RN-0015)', () => {
    const accountGroup = AccountGroup.create({ ownerId: new UniqueEntityID(), name: 'Cartões', type: AccountGroupType.CreditCard })

    expect(accountGroup.type).toBe(AccountGroupType.CreditCard)
  })

  it('deve lançar InvariantError quando o nome é vazio (RN-0016)', () => {
    expect(() => AccountGroup.create({ ownerId: new UniqueEntityID(), name: '   ' })).toThrow(InvariantError)
  })

  it('deve pertencer só ao dono informado (RN-0010)', () => {
    const accountGroup = AccountGroup.create({ ownerId: new UniqueEntityID('owner-a'), name: 'Bancos' })

    expect(accountGroup.isOwnedBy('owner-a')).toBe(true)
    expect(accountGroup.isOwnedBy('owner-b')).toBe(false)
  })

  it('deve trocar o nome', () => {
    const accountGroup = AccountGroup.create({ ownerId: new UniqueEntityID(), name: 'Bancos' })

    accountGroup.rename('Corretoras')

    expect(accountGroup.name).toBe('Corretoras')
  })

  it('deve lançar InvariantError ao trocar o nome por um vazio (RN-0016)', () => {
    const accountGroup = AccountGroup.create({ ownerId: new UniqueEntityID(), name: 'Bancos' })

    expect(() => accountGroup.rename('  ')).toThrow(InvariantError)
  })

  it('deve trocar o tipo (RN-0015)', () => {
    const accountGroup = AccountGroup.create({ ownerId: new UniqueEntityID(), name: 'Cartões' })

    accountGroup.changeType(AccountGroupType.CreditCard)

    expect(accountGroup.type).toBe(AccountGroupType.CreditCard)
  })
})
