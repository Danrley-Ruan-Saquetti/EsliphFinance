import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common'
import { z } from 'zod'

import { RefreshSessionUseCase } from '@domain/user/application/use-cases/refresh-session'
import { Public } from '@infra/auth/public-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'

const refreshSessionBodySchema = z.object({
  refreshToken: z.string().min(1, 'O token de renovação é obrigatório'),
})

type RefreshSessionBody = z.infer<typeof refreshSessionBodySchema>

@Public()
@Controller('/sessions/refresh')
export class RefreshSessionController {
  constructor(private readonly refreshSession: RefreshSessionUseCase) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async handle(@Body(new ZodValidationPipe(refreshSessionBodySchema)) body: RefreshSessionBody) {
    const result = await this.refreshSession.execute(body)

    if (result.isLeft()) {
      throw result.value
    }

    return result.value
  }
}
