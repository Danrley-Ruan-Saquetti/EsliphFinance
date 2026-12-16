import { Controller, Get, Param } from '@nestjs/common'
import { z } from 'zod'

import { GetCategoryUseCase } from '@domain/category/application/use-cases/get-category'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { CategoryPresenter } from '@infra/http/presenters/category-presenter'

const categoryIdParamSchema = z.uuid('A categoria deve ser um identificador válido')

@Controller('/categories/:categoryId')
export class GetCategoryController {
  constructor(private readonly getCategory: GetCategoryUseCase) {}

  @Get()
  async handle(@Param('categoryId', new ZodValidationPipe(categoryIdParamSchema)) categoryId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getCategory.execute({ categoryId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { category: CategoryPresenter.toHTTP(result.value.category) }
  }
}
