import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common'
import { z } from 'zod'

import { CreateCategoryUseCase } from '@domain/category/application/use-cases/create-category'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { CategoryPresenter } from '@infra/http/presenters/category-presenter'
import { categoryNatureSchema } from '@infra/http/schemas/category-nature-schema'

const createCategoryBodySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório'),
  nature: categoryNatureSchema,
  icon: z.string().trim().min(1, 'O ícone é obrigatório'),
  color: z.string().trim().min(1, 'A cor é obrigatória'),
  parentId: z.uuid('A categoria pai deve ser um identificador válido').optional(),
})

type CreateCategoryBody = z.infer<typeof createCategoryBodySchema>

@Controller('/categories')
export class CreateCategoryController {
  constructor(private readonly createCategory: CreateCategoryUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async handle(@Body(new ZodValidationPipe(createCategoryBodySchema)) body: CreateCategoryBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.createCategory.execute({ ...body, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { category: CategoryPresenter.toHTTP(result.value.category) }
  }
}
