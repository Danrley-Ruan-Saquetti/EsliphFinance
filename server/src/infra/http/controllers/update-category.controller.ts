import { Body, Controller, Param, Patch } from '@nestjs/common'
import { z } from 'zod'

import { UpdateCategoryUseCase } from '@domain/category/application/use-cases/update-category'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { CategoryPresenter } from '@infra/http/presenters/category-presenter'
import { categoryNatureSchema } from '@infra/http/schemas/category-nature-schema'

const categoryIdParamSchema = z.uuid('A categoria deve ser um identificador válido')

const updateCategoryBodySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório').optional(),
  nature: categoryNatureSchema.optional(),
  icon: z.string().trim().min(1, 'O ícone é obrigatório').optional(),
  color: z.string().trim().min(1, 'A cor é obrigatória').optional(),
  parentId: z.uuid('A categoria pai deve ser um identificador válido').nullable().optional(),
})

type UpdateCategoryBody = z.infer<typeof updateCategoryBodySchema>

@Controller('/categories/:categoryId')
export class UpdateCategoryController {
  constructor(private readonly updateCategory: UpdateCategoryUseCase) {}

  @Patch()
  async handle(
    @Param('categoryId', new ZodValidationPipe(categoryIdParamSchema)) categoryId: string,
    @Body(new ZodValidationPipe(updateCategoryBodySchema)) body: UpdateCategoryBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.updateCategory.execute({ ...body, categoryId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { category: CategoryPresenter.toHTTP(result.value.category) }
  }
}
