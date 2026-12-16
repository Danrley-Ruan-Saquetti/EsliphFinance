import { Controller, Get } from '@nestjs/common'

import { ListTagsUseCase } from '@domain/tag/application/use-cases/list-tags'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { TagPresenter } from '@infra/http/presenters/tag-presenter'

@Controller('/tags')
export class ListTagsController {
  constructor(private readonly listTags: ListTagsUseCase) {}

  @Get()
  async handle(@CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.listTags.execute({ ownerId: currentUser.id })

    return { tags: result.value.tags.map(tag => TagPresenter.toHTTP(tag)) }
  }
}
