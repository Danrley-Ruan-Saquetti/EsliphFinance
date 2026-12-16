import { Controller, Get, Param } from '@nestjs/common'
import { z } from 'zod'

import { GetAccountGroupUseCase } from '@domain/account/application/use-cases/get-account-group'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { AccountGroupPresenter } from '@infra/http/presenters/account-group-presenter'

const accountGroupIdParamSchema = z.uuid()

@Controller('/account-groups/:accountGroupId')
export class GetAccountGroupController {
  constructor(private readonly getAccountGroup: GetAccountGroupUseCase) {}

  @Get()
  async handle(
    @Param('accountGroupId', new ZodValidationPipe(accountGroupIdParamSchema)) accountGroupId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.getAccountGroup.execute({ accountGroupId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { accountGroup: AccountGroupPresenter.toHTTP(result.value.accountGroup) }
  }
}
