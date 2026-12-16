import { Body, Controller, Get, HttpCode, HttpStatus, Patch, Post } from '@nestjs/common'
import { z } from 'zod'

import { GetProfileUseCase } from '@domain/user/application/use-cases/get-profile'
import { RegisterUserUseCase } from '@domain/user/application/use-cases/register-user'
import { UpdateProfileUseCase } from '@domain/user/application/use-cases/update-profile'
import { Password } from '@domain/user/enterprise/value-objects/password'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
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

const updateProfileBodySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório').optional(),
  timeZone: timeZoneSchema.optional(),
  createPastTransactionsAsPlanned: z.boolean().optional(),
})

type RegisterUserBody = z.infer<typeof registerUserBodySchema>
type UpdateProfileBody = z.infer<typeof updateProfileBodySchema>

@Controller()
export class UserController {
  constructor(
    private readonly registerUser: RegisterUserUseCase,
    private readonly getProfile: GetProfileUseCase,
    private readonly updateProfile: UpdateProfileUseCase,
  ) {}

  @Public()
  @Post('/users')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body(new ZodValidationPipe(registerUserBodySchema)) body: RegisterUserBody) {
    const result = await this.registerUser.execute(body)

    if (result.isLeft()) {
      throw result.value
    }

    return { user: UserPresenter.toHTTP(result.value.user) }
  }

  @Get('/me')
  async getMe(@CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getProfile.execute({ userId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { user: UserPresenter.toHTTP(result.value.user) }
  }

  @Patch('/me')
  async updateMe(@Body(new ZodValidationPipe(updateProfileBodySchema)) body: UpdateProfileBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.updateProfile.execute({ ...body, userId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { user: UserPresenter.toHTTP(result.value.user) }
  }
}
