import { describe, expect, it } from 'vitest'

import { InvariantError } from '@core/errors/invariant-error'
import { Password } from '@domain/user/enterprise/value-objects/password'

describe('Password', () => {
  it('deve lançar InvariantError quando a senha tem 7 caracteres (RN-0003)', () => {
    expect(() => Password.create('1234567')).toThrow(InvariantError)
  })

  it('deve aceitar a senha com 8 caracteres (RN-0003)', () => {
    expect(Password.create('12345678').value).toBe('12345678')
  })

  it('deve aceitar a senha com 9 caracteres (RN-0003)', () => {
    expect(Password.create('123456789').value).toBe('123456789')
  })
})
