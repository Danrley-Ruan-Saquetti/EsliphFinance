import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common'
import { z } from 'zod'

import { CreateTagUseCase } from '@domain/tag/application/use-cases/create-tag'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { TagPresenter } from '@infra/http/presenters/tag-presenter'

const createTagBodySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório'),
})

type CreateTagBody = z.infer<typeof createTagBodySchema>

@Controller('/tags')
export class CreateTagController {
  constructor(private readonly createTag: CreateTagUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async handle(@Body(new ZodValidationPipe(createTagBodySchema)) body: CreateTagBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.createTag.execute({ ...body, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { tag: TagPresenter.toHTTP(result.value.tag) }
  }
}
