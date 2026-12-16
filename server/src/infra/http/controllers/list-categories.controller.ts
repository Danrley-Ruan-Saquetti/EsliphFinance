import { Controller, Get } from '@nestjs/common'

import { ListCategoriesUseCase } from '@domain/category/application/use-cases/list-categories'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { CategoryPresenter } from '@infra/http/presenters/category-presenter'

@Controller('/categories')
export class ListCategoriesController {
  constructor(private readonly listCategories: ListCategoriesUseCase) {}

  @Get()
  async handle(@CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.listCategories.execute({ ownerId: currentUser.id })

    return { categories: result.value.categories.map(CategoryPresenter.toHTTP) }
  }
}
