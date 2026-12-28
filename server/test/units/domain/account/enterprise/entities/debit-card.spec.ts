import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { DebitCard } from '@domain/account/enterprise/entities/debit-card'

describe('DebitCard', () => {
  it('deve criar o cartão de débito com o nome, a conta vinculada e o dono informados (RN-0010, RN-0027)', () => {
    const createdAt = new Date('2026-12-01T12:00:00Z')

    const debitCard = DebitCard.create({
      ownerId: new UniqueEntityID('owner-a'),
      accountId: new UniqueEntityID('account-1'),
      name: 'Débito Nubank',
      createdAt,
    })

    expect(debitCard.ownerId.toString()).toBe('owner-a')
    expect(debitCard.accountId.toString()).toBe('account-1')
    expect(debitCard.name).toBe('Débito Nubank')
    expect(debitCard.createdAt).toEqual(createdAt)
  })

  it('deve preencher a data de criação quando ela não é informada', () => {
    const debitCard = DebitCard.create({ ownerId: new UniqueEntityID(), accountId: new UniqueEntityID(), name: 'Débito Nubank' })

    expect(debitCard.createdAt).toBeInstanceOf(Date)
  })

  it('deve lançar InvariantError quando o nome é vazio (RN-0027)', () => {
    const props = { ownerId: new UniqueEntityID(), accountId: new UniqueEntityID(), name: '   ' }

    const create = () => DebitCard.create(props)

    expect(create).toThrow(InvariantError)
  })

  it('deve trocar o nome ao renomear', () => {
    const debitCard = DebitCard.create({ ownerId: new UniqueEntityID(), accountId: new UniqueEntityID(), name: 'Débito Nubank' })

    debitCard.rename('Débito Inter')

    expect(debitCard.name).toBe('Débito Inter')
  })

  it('deve lançar InvariantError quando o nome novo é vazio (RN-0027)', () => {
    const debitCard = DebitCard.create({ ownerId: new UniqueEntityID(), accountId: new UniqueEntityID(), name: 'Débito Nubank' })

    const rename = () => debitCard.rename('')

    expect(rename).toThrow(InvariantError)
    expect(debitCard.name).toBe('Débito Nubank')
  })

  it('deve trocar a conta vinculada ao vincular outra conta (RN-0026)', () => {
    const debitCard = DebitCard.create({ ownerId: new UniqueEntityID(), accountId: new UniqueEntityID('account-1'), name: 'Débito Nubank' })

    debitCard.linkTo(new UniqueEntityID('account-2'))

    expect(debitCard.accountId.toString()).toBe('account-2')
  })

  it('deve reconhecer o dono e recusar outro usuário (RN-0011)', () => {
    const debitCard = DebitCard.create({ ownerId: new UniqueEntityID('owner-a'), accountId: new UniqueEntityID(), name: 'Débito Nubank' })

    const ownedByA = debitCard.isOwnedBy('owner-a')
    const ownedByB = debitCard.isOwnedBy('owner-b')

    expect(ownedByA).toBe(true)
    expect(ownedByB).toBe(false)
  })

  it('deve comparar o nome sem distinguir maiúsculas e minúsculas (RN-0139)', () => {
    const debitCard = DebitCard.create({ ownerId: new UniqueEntityID(), accountId: new UniqueEntityID(), name: 'Débito Nubank' })

    const sameName = debitCard.hasName('DÉBITO NUBANK')
    const otherName = debitCard.hasName('Débito Inter')

    expect(sameName).toBe(true)
    expect(otherName).toBe(false)
  })

  it('deve nascer não arquivado', () => {
    const debitCard = DebitCard.create({ ownerId: new UniqueEntityID(), accountId: new UniqueEntityID(), name: 'Débito Nubank' })

    expect(debitCard.isArchived()).toBe(false)
    expect(debitCard.archivedAt).toBeUndefined()
  })

  it('deve guardar o instante do arquivamento ao arquivar (RN-0103, RN-0104)', () => {
    const archivedAt = new Date('2026-12-28T12:00:00Z')
    const debitCard = DebitCard.create({ ownerId: new UniqueEntityID(), accountId: new UniqueEntityID(), name: 'Débito Nubank' })

    debitCard.archive(archivedAt)

    expect(debitCard.isArchived()).toBe(true)
    expect(debitCard.archivedAt).toEqual(archivedAt)
  })

  it('deve manter o instante original ao arquivar o cartão já arquivado (RN-0104)', () => {
    const archivedAt = new Date('2026-12-01T12:00:00Z')
    const debitCard = DebitCard.create({ ownerId: new UniqueEntityID(), accountId: new UniqueEntityID(), name: 'Débito Nubank', archivedAt })

    debitCard.archive(new Date('2026-12-28T12:00:00Z'))

    expect(debitCard.archivedAt).toEqual(archivedAt)
  })

  it('deve deixar de estar arquivado ao desarquivar (RN-0105)', () => {
    const debitCard = DebitCard.create({
      ownerId: new UniqueEntityID(),
      accountId: new UniqueEntityID(),
      name: 'Débito Nubank',
      archivedAt: new Date('2026-12-01T12:00:00Z'),
    })

    debitCard.unarchive()

    expect(debitCard.isArchived()).toBe(false)
    expect(debitCard.archivedAt).toBeUndefined()
  })
})
