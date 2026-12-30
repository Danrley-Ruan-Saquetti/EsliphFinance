import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common'
import { z } from 'zod'

import { ArchiveCategoryUseCase } from '@domain/category/application/use-cases/archive-category'
import { CreateCategoryUseCase } from '@domain/category/application/use-cases/create-category'
import { DeleteCategoryUseCase } from '@domain/category/application/use-cases/delete-category'
import { GetCategoryUseCase } from '@domain/category/application/use-cases/get-category'
import { ListCategoriesUseCase } from '@domain/category/application/use-cases/list-categories'
import { UnarchiveCategoryUseCase } from '@domain/category/application/use-cases/unarchive-category'
import { UpdateCategoryUseCase } from '@domain/category/application/use-cases/update-category'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { CategoryPresenter } from '@infra/http/presenters/category-presenter'
import { categoryNatureSchema } from '@infra/http/schemas/category-nature-schema'
import { listSelectionQuerySchema, type ListSelectionQuery } from '@infra/http/schemas/list-selection-query-schema'

const categoryIdParamSchema = z.uuid('A categoria deve ser um identificador válido')

const createCategoryBodySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório'),
  nature: categoryNatureSchema,
  icon: z.string().trim().min(1, 'O ícone é obrigatório'),
  color: z.string().trim().min(1, 'A cor é obrigatória'),
  parentId: z.uuid('A categoria pai deve ser um identificador válido').optional(),
})

const updateCategoryBodySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório').optional(),
  nature: categoryNatureSchema.optional(),
  icon: z.string().trim().min(1, 'O ícone é obrigatório').optional(),
  color: z.string().trim().min(1, 'A cor é obrigatória').optional(),
  parentId: z.uuid('A categoria pai deve ser um identificador válido').nullable().optional(),
})

type CreateCategoryBody = z.infer<typeof createCategoryBodySchema>
type UpdateCategoryBody = z.infer<typeof updateCategoryBodySchema>

@Controller('/categories')
export class CategoryController {
  constructor(
    private readonly createCategory: CreateCategoryUseCase,
    private readonly listCategories: ListCategoriesUseCase,
    private readonly getCategory: GetCategoryUseCase,
    private readonly updateCategory: UpdateCategoryUseCase,
    private readonly archiveCategory: ArchiveCategoryUseCase,
    private readonly unarchiveCategory: UnarchiveCategoryUseCase,
    private readonly deleteCategory: DeleteCategoryUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body(new ZodValidationPipe(createCategoryBodySchema)) body: CreateCategoryBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.createCategory.execute({ ...body, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { category: CategoryPresenter.toHTTP(result.value.category) }
  }

  @Get()
  async list(@Query(new ZodValidationPipe(listSelectionQuerySchema)) query: ListSelectionQuery, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.listCategories.execute({ ...query, ownerId: currentUser.id })

    return { categories: result.value.categories.map(CategoryPresenter.toHTTP) }
  }

  @Get('/:categoryId')
  async get(@Param('categoryId', new ZodValidationPipe(categoryIdParamSchema)) categoryId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getCategory.execute({ categoryId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { category: CategoryPresenter.toHTTP(result.value.category) }
  }

  @Patch('/:categoryId')
  async update(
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

  @Patch('/:categoryId/archive')
  async archive(@Param('categoryId', new ZodValidationPipe(categoryIdParamSchema)) categoryId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.archiveCategory.execute({ categoryId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { category: CategoryPresenter.toHTTP(result.value.category) }
  }

  @Patch('/:categoryId/unarchive')
  async unarchive(@Param('categoryId', new ZodValidationPipe(categoryIdParamSchema)) categoryId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.unarchiveCategory.execute({ categoryId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { category: CategoryPresenter.toHTTP(result.value.category) }
  }

  @Delete('/:categoryId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('categoryId', new ZodValidationPipe(categoryIdParamSchema)) categoryId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<void> {
    const result = await this.deleteCategory.execute({ categoryId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }
}
