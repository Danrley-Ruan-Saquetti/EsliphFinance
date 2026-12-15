import { ExecutionContext } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { JwtService } from '@nestjs/jwt'
import { beforeEach, describe, expect, it } from 'vitest'

import { AuthenticatedRequest } from '@infra/auth/authenticated-request'
import { UnauthenticatedError } from '@infra/auth/errors/unauthenticated-error'
import { JwtAuthGuard } from '@infra/auth/jwt-auth-guard'
import { Public } from '@infra/auth/public-decorator'
import { FakeClock } from '@tests/fakes/fake-clock'

const SECRET = 'esliph-finance-test-secret-key-with-32-chars'
const USER_ID = '0b6f0f4a-6d2c-4a5d-9e1f-3a6c1d7b2e84'
const NOW = new Date('2026-12-15T12:00:00Z')
const NOW_IN_SECONDS = 1797336000
const FIFTEEN_MINUTES_IN_SECONDS = 900

class ProtectedController {
  handle() {}
}

@Public()
class PublicController {
  handle() {}
}

function makeExecutionContext(request: Partial<AuthenticatedRequest>, controller: new () => { handle(): void }): ExecutionContext {
  return {
    getHandler: () => controller.prototype.handle,
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext
}

function signToken(payload: object, secret = SECRET): string {
  return new JwtService({ secret }).sign({ iat: NOW_IN_SECONDS, exp: NOW_IN_SECONDS + FIFTEEN_MINUTES_IN_SECONDS, ...payload })
}

let clock: FakeClock
let sut: JwtAuthGuard

describe('JwtAuthGuard', () => {
  beforeEach(() => {
    clock = new FakeClock(NOW)
    sut = new JwtAuthGuard(new Reflector(), new JwtService({ secret: SECRET }), clock)
  })

  it('deve liberar a rota marcada com @Public() sem credencial', async () => {
    const context = makeExecutionContext({ headers: {} }, PublicController)

    await expect(sut.canActivate(context)).resolves.toBe(true)
  })

  it('deve anexar à requisição o usuário do token válido (RNF-0005, RN-0011)', async () => {
    const request: Partial<AuthenticatedRequest> = { headers: { authorization: `Bearer ${signToken({ sub: USER_ID })}` } }

    const allowed = await sut.canActivate(makeExecutionContext(request, ProtectedController))

    expect(allowed).toBe(true)
    expect(request.user).toEqual({ id: USER_ID })
  })

  it('deve lançar UnauthenticatedError quando o header está ausente (ADR-0007)', async () => {
    const context = makeExecutionContext({ headers: {} }, ProtectedController)

    await expect(sut.canActivate(context)).rejects.toBeInstanceOf(UnauthenticatedError)
  })

  it('deve lançar UnauthenticatedError quando o esquema não é Bearer (ADR-0007)', async () => {
    const context = makeExecutionContext({ headers: { authorization: `Basic ${signToken({ sub: USER_ID })}` } }, ProtectedController)

    await expect(sut.canActivate(context)).rejects.toBeInstanceOf(UnauthenticatedError)
  })

  it('deve lançar UnauthenticatedError quando a assinatura é inválida (ADR-0007)', async () => {
    const token = signToken({ sub: USER_ID }, 'outro-segredo-com-pelo-menos-32-caracteres')
    const context = makeExecutionContext({ headers: { authorization: `Bearer ${token}` } }, ProtectedController)

    await expect(sut.canActivate(context)).rejects.toBeInstanceOf(UnauthenticatedError)
  })

  it('deve lançar UnauthenticatedError quando o token venceu (RN-0005, ADR-0007)', async () => {
    const context = makeExecutionContext({ headers: { authorization: `Bearer ${signToken({ sub: USER_ID })}` } }, ProtectedController)

    clock.setNow(new Date('2026-12-15T12:15:00Z'))

    await expect(sut.canActivate(context)).rejects.toBeInstanceOf(UnauthenticatedError)
  })

  it('deve lançar UnauthenticatedError quando o sub não é UUID (ADR-0007)', async () => {
    const context = makeExecutionContext({ headers: { authorization: `Bearer ${signToken({ sub: 'user-1' })}` } }, ProtectedController)

    await expect(sut.canActivate(context)).rejects.toBeInstanceOf(UnauthenticatedError)
  })
})
