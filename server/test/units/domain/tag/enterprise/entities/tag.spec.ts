import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Tag } from '@domain/tag/enterprise/entities/tag'

describe('Tag', () => {
  it('deve criar a tag com o nome e o dono informados (RN-0010, RN-0036)', () => {
    const ownerId = new UniqueEntityID('owner-a')
    const createdAt = new Date('2026-12-01T12:00:00Z')

    const tag = Tag.create({ ownerId, name: 'Viagem', createdAt })

    expect(tag.ownerId.toString()).toBe('owner-a')
    expect(tag.name).toBe('Viagem')
    expect(tag.createdAt).toEqual(createdAt)
  })

  it('deve preencher a data de criação quando ela não é informada', () => {
    const tag = Tag.create({ ownerId: new UniqueEntityID(), name: 'Viagem' })

    expect(tag.createdAt).toBeInstanceOf(Date)
  })

  it('deve lançar InvariantError quando o nome é vazio (RN-0036)', () => {
    const ownerId = new UniqueEntityID()

    const create = () => Tag.create({ ownerId, name: '   ' })

    expect(create).toThrow(InvariantError)
  })

  it('deve trocar o nome ao renomear', () => {
    const tag = Tag.create({ ownerId: new UniqueEntityID(), name: 'Viagem' })

    tag.rename('Férias')

    expect(tag.name).toBe('Férias')
  })

  it('deve lançar InvariantError quando o nome novo é vazio (RN-0036)', () => {
    const tag = Tag.create({ ownerId: new UniqueEntityID(), name: 'Viagem' })

    const rename = () => tag.rename('')

    expect(rename).toThrow(InvariantError)
  })

  it('deve reconhecer o dono e recusar outro usuário (RN-0011)', () => {
    const tag = Tag.create({ ownerId: new UniqueEntityID('owner-a'), name: 'Viagem' })

    const ownedByA = tag.isOwnedBy('owner-a')
    const ownedByB = tag.isOwnedBy('owner-b')

    expect(ownedByA).toBe(true)
    expect(ownedByB).toBe(false)
  })

  it('deve comparar o nome sem distinguir maiúsculas e minúsculas (RN-0140)', () => {
    const tag = Tag.create({ ownerId: new UniqueEntityID(), name: 'Viagem' })

    const sameName = tag.hasName('VIAGEM')
    const otherName = tag.hasName('Viagens')

    expect(sameName).toBe(true)
    expect(otherName).toBe(false)
  })
})
