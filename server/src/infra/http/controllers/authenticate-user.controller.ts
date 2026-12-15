import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common'
import { z } from 'zod'

import { AuthenticateUserUseCase } from '@domain/user/application/use-cases/authenticate-user'
import { Public } from '@infra/auth/public-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'

const authenticateUserBodySchema = z.object({
  email: z.string().min(1, 'O e-mail é obrigatório'),
  password: z.string().min(1, 'A senha é obrigatória'),
})

type AuthenticateUserBody = z.infer<typeof authenticateUserBodySchema>

@Public()
@Controller('/sessions')
export class AuthenticateUserController {
  constructor(private readonly authenticateUser: AuthenticateUserUseCase) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async handle(@Body(new ZodValidationPipe(authenticateUserBodySchema)) body: AuthenticateUserBody) {
    const result = await this.authenticateUser.execute(body)

    if (result.isLeft()) {
      throw result.value
    }

    return result.value
  }
}
