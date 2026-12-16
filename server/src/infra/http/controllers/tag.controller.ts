import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common'
import { z } from 'zod'

import { CreateTagUseCase } from '@domain/tag/application/use-cases/create-tag'
import { DeleteTagUseCase } from '@domain/tag/application/use-cases/delete-tag'
import { EditTagUseCase } from '@domain/tag/application/use-cases/edit-tag'
import { GetTagUseCase } from '@domain/tag/application/use-cases/get-tag'
import { ListTagsUseCase } from '@domain/tag/application/use-cases/list-tags'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { TagPresenter } from '@infra/http/presenters/tag-presenter'

const tagIdParamSchema = z.uuid()

const createTagBodySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório'),
})

const editTagBodySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório'),
})

type CreateTagBody = z.infer<typeof createTagBodySchema>
type EditTagBody = z.infer<typeof editTagBodySchema>

@Controller('/tags')
export class TagController {
  constructor(
    private readonly createTag: CreateTagUseCase,
    private readonly listTags: ListTagsUseCase,
    private readonly getTag: GetTagUseCase,
    private readonly editTag: EditTagUseCase,
    private readonly deleteTag: DeleteTagUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body(new ZodValidationPipe(createTagBodySchema)) body: CreateTagBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.createTag.execute({ ...body, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { tag: TagPresenter.toHTTP(result.value.tag) }
  }

  @Get()
  async list(@CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.listTags.execute({ ownerId: currentUser.id })

    return { tags: result.value.tags.map(tag => TagPresenter.toHTTP(tag)) }
  }

  @Get('/:tagId')
  async get(@Param('tagId', new ZodValidationPipe(tagIdParamSchema)) tagId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getTag.execute({ tagId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { tag: TagPresenter.toHTTP(result.value.tag) }
  }

  @Patch('/:tagId')
  async edit(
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

  @Delete('/:tagId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param('tagId', new ZodValidationPipe(tagIdParamSchema)) tagId: string, @CurrentUser() currentUser: AuthenticatedUser): Promise<void> {
    const result = await this.deleteTag.execute({ tagId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }
}
