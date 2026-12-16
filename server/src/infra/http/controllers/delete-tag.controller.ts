import { Controller, Delete, HttpCode, HttpStatus, Param } from '@nestjs/common'
import { z } from 'zod'

import { DeleteTagUseCase } from '@domain/tag/application/use-cases/delete-tag'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'

const tagIdParamSchema = z.uuid()

@Controller('/tags/:tagId')
export class DeleteTagController {
  constructor(private readonly deleteTag: DeleteTagUseCase) {}

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async handle(@Param('tagId', new ZodValidationPipe(tagIdParamSchema)) tagId: string, @CurrentUser() currentUser: AuthenticatedUser): Promise<void> {
    const result = await this.deleteTag.execute({ tagId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }
}
