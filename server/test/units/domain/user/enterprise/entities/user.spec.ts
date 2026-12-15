import { describe, expect, it } from 'vitest'

import { InvariantError } from '@core/errors/invariant-error'
import { TimeZone } from '@core/value-objects/time-zone'
import { User } from '@domain/user/enterprise/entities/user'

describe('User', () => {
  it('deve usar o fuso America/Sao_Paulo quando nenhum é informado (RN-0001)', () => {
    const user = User.create({ name: 'Ana', email: 'ana@example.com', passwordHash: 'hash' })

    expect(user.timeZone.id).toBe('America/Sao_Paulo')
  })

  it('deve manter o fuso informado (RN-0001)', () => {
    const user = User.create({ name: 'Ana', email: 'ana@example.com', passwordHash: 'hash', timeZone: TimeZone.create('UTC') })

    expect(user.timeZone.id).toBe('UTC')
  })

  it('deve lançar InvariantError quando o nome é vazio (RN-0001)', () => {
    expect(() => User.create({ name: '   ', email: 'ana@example.com', passwordHash: 'hash' })).toThrow(InvariantError)
  })

  it('deve guardar o e-mail em minúsculas e sem espaços nas pontas (RN-0177)', () => {
    const user = User.create({ name: 'Ana', email: ' Ana@Example.COM ', passwordHash: 'hash' })

    expect(user.email).toBe('ana@example.com')
  })

  it('deve nascer não excluído', () => {
    const user = User.create({ name: 'Ana', email: 'ana@example.com', passwordHash: 'hash' })

    expect(user.isDeleted()).toBe(false)
    expect(user.deletedAt).toBeUndefined()
  })

  it('deve estar excluído quando tem data de exclusão (RN-0012)', () => {
    const deletedAt = new Date('2026-12-01T12:00:00Z')

    const user = User.create({ name: 'Ana', email: 'ana@example.com', passwordHash: 'hash', deletedAt })

    expect(user.isDeleted()).toBe(true)
    expect(user.deletedAt).toEqual(deletedAt)
  })
})
