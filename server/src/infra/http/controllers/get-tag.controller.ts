import { Controller, Get, Param } from '@nestjs/common'
import { z } from 'zod'

import { GetTagUseCase } from '@domain/tag/application/use-cases/get-tag'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { TagPresenter } from '@infra/http/presenters/tag-presenter'

const tagIdParamSchema = z.uuid()

@Controller('/tags/:tagId')
export class GetTagController {
  constructor(private readonly getTag: GetTagUseCase) {}

  @Get()
  async handle(@Param('tagId', new ZodValidationPipe(tagIdParamSchema)) tagId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getTag.execute({ tagId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { tag: TagPresenter.toHTTP(result.value.tag) }
  }
}
