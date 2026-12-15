import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common'
import { z } from 'zod'

import { EndSessionUseCase } from '@domain/user/application/use-cases/end-session'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'

const endSessionBodySchema = z.object({
  refreshToken: z.string().min(1, 'O token de renovação é obrigatório'),
})

type EndSessionBody = z.infer<typeof endSessionBodySchema>

@Controller('/sessions/logout')
export class EndSessionController {
  constructor(private readonly endSession: EndSessionUseCase) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  async handle(@Body(new ZodValidationPipe(endSessionBodySchema)) body: EndSessionBody, @CurrentUser() currentUser: AuthenticatedUser): Promise<void> {
    const result = await this.endSession.execute({ ...body, userId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }
}
