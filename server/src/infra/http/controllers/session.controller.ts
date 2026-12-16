import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common'
import { z } from 'zod'

import { AuthenticateUserUseCase } from '@domain/user/application/use-cases/authenticate-user'
import { EndSessionUseCase } from '@domain/user/application/use-cases/end-session'
import { RefreshSessionUseCase } from '@domain/user/application/use-cases/refresh-session'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { Public } from '@infra/auth/public-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'

const authenticateUserBodySchema = z.object({
  email: z.string().min(1, 'O e-mail é obrigatório'),
  password: z.string().min(1, 'A senha é obrigatória'),
})

const refreshSessionBodySchema = z.object({
  refreshToken: z.string().min(1, 'O token de renovação é obrigatório'),
})

const endSessionBodySchema = z.object({
  refreshToken: z.string().min(1, 'O token de renovação é obrigatório'),
})

type AuthenticateUserBody = z.infer<typeof authenticateUserBodySchema>
type RefreshSessionBody = z.infer<typeof refreshSessionBodySchema>
type EndSessionBody = z.infer<typeof endSessionBodySchema>

@Controller('/sessions')
export class SessionController {
  constructor(
    private readonly authenticateUser: AuthenticateUserUseCase,
    private readonly refreshSession: RefreshSessionUseCase,
    private readonly endSession: EndSessionUseCase,
  ) {}

  @Public()
  @Post()
  @HttpCode(HttpStatus.OK)
  async authenticate(@Body(new ZodValidationPipe(authenticateUserBodySchema)) body: AuthenticateUserBody) {
    const result = await this.authenticateUser.execute(body)

    if (result.isLeft()) {
      throw result.value
    }

    return result.value
  }

  @Public()
  @Post('/refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Body(new ZodValidationPipe(refreshSessionBodySchema)) body: RefreshSessionBody) {
    const result = await this.refreshSession.execute(body)

    if (result.isLeft()) {
      throw result.value
    }

    return result.value
  }

  @Post('/logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async end(@Body(new ZodValidationPipe(endSessionBodySchema)) body: EndSessionBody, @CurrentUser() currentUser: AuthenticatedUser): Promise<void> {
    const result = await this.endSession.execute({ ...body, userId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }
}
