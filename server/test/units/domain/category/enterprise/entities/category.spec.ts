import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Category } from '@domain/category/enterprise/entities/category'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'

const ownerId = new UniqueEntityID('owner-1')
const ARCHIVED_AT = new Date('2026-12-01T12:00:00Z')
const validProps = { ownerId, name: 'Alimentação', nature: CategoryNature.Expense, icon: 'utensils', color: '#ff8800' }

describe('Category', () => {
  it('deve criar a categoria com nome, natureza, ícone e cor (RN-0029, RN-0030)', () => {
    const category = Category.create(validProps)

    expect(category.name).toBe('Alimentação')
    expect(category.nature).toBe(CategoryNature.Expense)
    expect(category.icon).toBe('utensils')
    expect(category.color).toBe('#ff8800')
    expect(category.ownerId).toBe(ownerId)
    expect(category.createdAt).toBeInstanceOf(Date)
  })

  it('deve nascer como categoria raiz quando não tem categoria pai (RN-0031)', () => {
    const category = Category.create(validProps)

    expect(category.parentId).toBeUndefined()
    expect(category.isSubcategory()).toBe(false)
  })

  it('deve ser subcategoria quando tem categoria pai (RN-0031)', () => {
    const parentId = new UniqueEntityID('parent-1')

    const category = Category.create({ ...validProps, parentId })

    expect(category.parentId).toBe(parentId)
    expect(category.isSubcategory()).toBe(true)
  })

  it('deve manter a data de criação informada', () => {
    const createdAt = new Date('2026-12-01T12:00:00Z')

    const category = Category.create({ ...validProps, createdAt })

    expect(category.createdAt).toEqual(createdAt)
  })

  it('deve lançar InvariantError quando o nome é vazio (RN-0029)', () => {
    expect(() => Category.create({ ...validProps, name: '   ' })).toThrow(InvariantError)
  })

  it('deve lançar InvariantError quando o ícone é vazio (RN-0029)', () => {
    expect(() => Category.create({ ...validProps, icon: '' })).toThrow(InvariantError)
  })

  it('deve lançar InvariantError quando a cor é vazia (RN-0029)', () => {
    expect(() => Category.create({ ...validProps, color: ' ' })).toThrow(InvariantError)
  })

  it('deve reconhecer o dono', () => {
    const category = Category.create(validProps)

    expect(category.isOwnedBy('owner-1')).toBe(true)
    expect(category.isOwnedBy('owner-2')).toBe(false)
  })

  it('deve comparar o nome sem distinguir maiúsculas e minúsculas (RN-0141)', () => {
    const category = Category.create(validProps)

    expect(category.hasName('ALIMENTAÇÃO')).toBe(true)
    expect(category.hasName('alimentação')).toBe(true)
    expect(category.hasName('Alimentos')).toBe(false)
  })

  it('deve aceitar subcategoria de mesma natureza da categoria pai (RN-0033)', () => {
    expect(Category.isSubcategoryNatureCompatible(CategoryNature.Expense, CategoryNature.Expense)).toBe(true)
    expect(Category.isSubcategoryNatureCompatible(CategoryNature.Income, CategoryNature.Income)).toBe(true)
  })

  it('deve aceitar qualquer natureza de subcategoria quando a categoria pai é "Ambas" (RN-0033)', () => {
    expect(Category.isSubcategoryNatureCompatible(CategoryNature.Both, CategoryNature.Income)).toBe(true)
    expect(Category.isSubcategoryNatureCompatible(CategoryNature.Both, CategoryNature.Expense)).toBe(true)
    expect(Category.isSubcategoryNatureCompatible(CategoryNature.Both, CategoryNature.Both)).toBe(true)
  })

  it('deve recusar subcategoria de natureza diferente, inclusive "Ambas", sob categoria pai de natureza única (RN-0033)', () => {
    expect(Category.isSubcategoryNatureCompatible(CategoryNature.Expense, CategoryNature.Income)).toBe(false)
    expect(Category.isSubcategoryNatureCompatible(CategoryNature.Expense, CategoryNature.Both)).toBe(false)
    expect(Category.isSubcategoryNatureCompatible(CategoryNature.Income, CategoryNature.Both)).toBe(false)
  })

  it('deve alterar nome, natureza, ícone, cor e categoria pai', () => {
    const category = Category.create(validProps)
    const parentId = new UniqueEntityID('parent-1')

    category.rename('Mercado')
    category.changeNature(CategoryNature.Both)
    category.changeIcon('cart')
    category.changeColor('#00ff00')
    category.moveTo(parentId)

    expect(category.name).toBe('Mercado')
    expect(category.nature).toBe(CategoryNature.Both)
    expect(category.icon).toBe('cart')
    expect(category.color).toBe('#00ff00')
    expect(category.parentId).toBe(parentId)
  })

  it('deve voltar a ser categoria raiz quando é movida para fora da categoria pai (RN-0031)', () => {
    const category = Category.create({ ...validProps, parentId: new UniqueEntityID('parent-1') })

    category.moveTo(undefined)

    expect(category.isSubcategory()).toBe(false)
  })

  it('deve lançar InvariantError quando o nome, o ícone ou a cor novos são vazios (RN-0029)', () => {
    const category = Category.create(validProps)

    expect(() => category.rename(' ')).toThrow(InvariantError)
    expect(() => category.changeIcon('')).toThrow(InvariantError)
    expect(() => category.changeColor('  ')).toThrow(InvariantError)
  })

  it('deve nascer desarquivada', () => {
    const category = Category.create(validProps)

    expect(category.archivedAt).toBeUndefined()
    expect(category.isArchived()).toBe(false)
  })

  it('deve ser arquivada no instante informado (RN-0035)', () => {
    const category = Category.create(validProps)
    const archivedAt = new Date('2026-12-17T12:00:00Z')

    category.archive(archivedAt)

    expect(category.isArchived()).toBe(true)
    expect(category.archivedAt).toEqual(archivedAt)
  })

  it('deve manter o instante do primeiro arquivamento quando é arquivada de novo (RN-0035)', () => {
    const firstArchivedAt = new Date('2026-12-17T12:00:00Z')
    const category = Category.create({ ...validProps, archivedAt: firstArchivedAt })

    category.archive(new Date('2026-12-18T12:00:00Z'))

    expect(category.archivedAt).toEqual(firstArchivedAt)
  })

  it('deve ser desarquivada (RN-0083)', () => {
    const category = Category.create({ ...validProps, archivedAt: new Date('2026-12-17T12:00:00Z') })

    category.unarchive()

    expect(category.isArchived()).toBe(false)
    expect(category.archivedAt).toBeUndefined()
  })

  it('deve continuar desarquivada quando é desarquivada sem estar arquivada (RN-0083)', () => {
    const category = Category.create(validProps)

    category.unarchive()

    expect(category.isArchived()).toBe(false)
  })

  it.each([
    { scenario: 'a raiz não arquivada', archivedAt: undefined, parentArchivedAt: null, expected: true },
    { scenario: 'a raiz arquivada', archivedAt: ARCHIVED_AT, parentArchivedAt: null, expected: false },
    { scenario: 'a subcategoria de uma categoria ativa', archivedAt: undefined, parentArchivedAt: undefined, expected: true },
    { scenario: 'a subcategoria arquivada de uma categoria ativa', archivedAt: ARCHIVED_AT, parentArchivedAt: undefined, expected: false },
    { scenario: 'a subcategoria não arquivada de uma arquivada', archivedAt: undefined, parentArchivedAt: ARCHIVED_AT, expected: false },
  ])('deve responder $expected para a seleção quando é $scenario (RN-0035, RN-0084)', ({ archivedAt, parentArchivedAt, expected }) => {
    const parent = parentArchivedAt === null ? null : Category.create({ ...validProps, archivedAt: parentArchivedAt })
    const category = Category.create({ ...validProps, parentId: parent?.id, archivedAt })

    expect(category.isSelectable(parent)).toBe(expected)
  })
})
