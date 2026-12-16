import { Body, Controller, Param, Patch } from '@nestjs/common'
import { z } from 'zod'

import { EditTagUseCase } from '@domain/tag/application/use-cases/edit-tag'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { TagPresenter } from '@infra/http/presenters/tag-presenter'

const tagIdParamSchema = z.uuid()

const editTagBodySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório'),
})

type EditTagBody = z.infer<typeof editTagBodySchema>

@Controller('/tags/:tagId')
export class EditTagController {
  constructor(private readonly editTag: EditTagUseCase) {}

  @Patch()
  async handle(
    @Param('tagId', new ZodValidationPipe(tagIdParamSchema)) tagId: string,
    @Body(new ZodValidationPipe(editTagBodySchema)) body: EditTagBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.editTag.execute({ ...body, tagId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { tag: TagPresenter.toHTTP(result.value.tag) }
  }
}
