import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common'
import { z } from 'zod'

import { CreateAccountGroupUseCase } from '@domain/account/application/use-cases/create-account-group'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { AccountGroupPresenter } from '@infra/http/presenters/account-group-presenter'
import { accountGroupTypeSchema } from '@infra/http/schemas/account-group-type-schema'

const createAccountGroupBodySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório'),
  type: accountGroupTypeSchema.optional(),
})

type CreateAccountGroupBody = z.infer<typeof createAccountGroupBodySchema>

@Controller('/account-groups')
export class CreateAccountGroupController {
  constructor(private readonly createAccountGroup: CreateAccountGroupUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async handle(@Body(new ZodValidationPipe(createAccountGroupBodySchema)) body: CreateAccountGroupBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.createAccountGroup.execute({ ...body, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { accountGroup: AccountGroupPresenter.toHTTP(result.value.accountGroup) }
  }
}
