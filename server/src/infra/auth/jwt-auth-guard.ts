import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { JwtService } from '@nestjs/jwt'
import { z } from 'zod'

import { Clock } from '@core/clock'
import { AuthenticatedRequest } from '@infra/auth/authenticated-request'
import { UnauthenticatedError } from '@infra/auth/errors/unauthenticated-error'
import { PUBLIC_ROUTE } from '@infra/auth/public-decorator'

const BEARER_PREFIX = 'Bearer '
const MILLISECONDS_PER_SECOND = 1000

const accessTokenPayloadSchema = z.object({ sub: z.uuid() })

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly clock: Clock,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(PUBLIC_ROUTE, [context.getHandler(), context.getClass()])

    if (isPublic) {return true}

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const userId = await this.userIdFrom(request.headers.authorization)

    if (userId === undefined) {
      throw new UnauthenticatedError()
    }

    request.user = { id: userId }

    return true
  }

  private async userIdFrom(authorization: string | undefined): Promise<string | undefined> {
    if (!authorization?.startsWith(BEARER_PREFIX)) {return undefined}

    try {
      const payload: unknown = await this.jwtService.verifyAsync(authorization.slice(BEARER_PREFIX.length), {
        algorithms: ['HS256'],
        clockTimestamp: Math.floor(this.clock.now().getTime() / MILLISECONDS_PER_SECOND),
      })

      return accessTokenPayloadSchema.safeParse(payload).data?.sub
    } catch {
      return undefined
    }
  }
}
