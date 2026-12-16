import { Controller, Delete, HttpCode, HttpStatus, Param } from '@nestjs/common'
import { z } from 'zod'

import { DeleteAccountGroupUseCase } from '@domain/account/application/use-cases/delete-account-group'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'

const accountGroupIdParamSchema = z.uuid()

@Controller('/account-groups/:accountGroupId')
export class DeleteAccountGroupController {
  constructor(private readonly deleteAccountGroup: DeleteAccountGroupUseCase) {}

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async handle(
    @Param('accountGroupId', new ZodValidationPipe(accountGroupIdParamSchema)) accountGroupId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<void> {
    const result = await this.deleteAccountGroup.execute({ accountGroupId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }
}
