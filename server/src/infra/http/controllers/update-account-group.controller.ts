import { Body, Controller, Param, Patch } from '@nestjs/common'
import { z } from 'zod'

import { UpdateAccountGroupUseCase } from '@domain/account/application/use-cases/update-account-group'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { AccountGroupPresenter } from '@infra/http/presenters/account-group-presenter'
import { accountGroupTypeSchema } from '@infra/http/schemas/account-group-type-schema'

const accountGroupIdParamSchema = z.uuid()

const updateAccountGroupBodySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório').optional(),
  type: accountGroupTypeSchema.optional(),
})

type UpdateAccountGroupBody = z.infer<typeof updateAccountGroupBodySchema>

@Controller('/account-groups/:accountGroupId')
export class UpdateAccountGroupController {
  constructor(private readonly updateAccountGroup: UpdateAccountGroupUseCase) {}

  @Patch()
  async handle(
    @Param('accountGroupId', new ZodValidationPipe(accountGroupIdParamSchema)) accountGroupId: string,
    @Body(new ZodValidationPipe(updateAccountGroupBodySchema)) body: UpdateAccountGroupBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.updateAccountGroup.execute({ ...body, accountGroupId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { accountGroup: AccountGroupPresenter.toHTTP(result.value.accountGroup) }
  }
}
