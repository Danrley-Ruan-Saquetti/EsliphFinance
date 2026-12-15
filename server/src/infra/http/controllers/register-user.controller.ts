import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common'
import { z } from 'zod'

import { RegisterUserUseCase } from '@domain/user/application/use-cases/register-user'
import { Password } from '@domain/user/enterprise/value-objects/password'
import { Public } from '@infra/auth/public-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { UserPresenter } from '@infra/http/presenters/user-presenter'
import { timeZoneSchema } from '@infra/http/schemas/time-zone-schema'

const registerUserBodySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório'),
  email: z.email('O e-mail deve ser válido'),
  password: z.string().min(Password.MIN_LENGTH, 'A senha deve conter no mínimo 8 caracteres'),
  timeZone: timeZoneSchema.optional(),
})

type RegisterUserBody = z.infer<typeof registerUserBodySchema>

@Public()
@Controller('/users')
export class RegisterUserController {
  constructor(private readonly registerUser: RegisterUserUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async handle(@Body(new ZodValidationPipe(registerUserBodySchema)) body: RegisterUserBody) {
    const result = await this.registerUser.execute(body)

    if (result.isLeft()) {
      throw result.value
    }

    return { user: UserPresenter.toHTTP(result.value.user) }
  }
}
