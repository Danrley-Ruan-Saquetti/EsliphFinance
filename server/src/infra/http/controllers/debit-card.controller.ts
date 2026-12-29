import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common'
import { z } from 'zod'

import { ArchiveDebitCardUseCase } from '@domain/account/application/use-cases/archive-debit-card'
import { CreateDebitCardUseCase } from '@domain/account/application/use-cases/create-debit-card'
import { DeleteDebitCardUseCase } from '@domain/account/application/use-cases/delete-debit-card'
import { GetDebitCardUseCase } from '@domain/account/application/use-cases/get-debit-card'
import { ListDebitCardsUseCase } from '@domain/account/application/use-cases/list-debit-cards'
import { UnarchiveDebitCardUseCase } from '@domain/account/application/use-cases/unarchive-debit-card'
import { UpdateDebitCardUseCase } from '@domain/account/application/use-cases/update-debit-card'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { DebitCardPresenter } from '@infra/http/presenters/debit-card-presenter'
import { listSelectionQuerySchema, type ListSelectionQuery } from '@infra/http/schemas/list-selection-query-schema'

const debitCardIdParamSchema = z.uuid('O cartão de débito deve ser um identificador válido')

const createDebitCardBodySchema = z.object({
  accountId: z.uuid('A conta vinculada deve ser um identificador válido'),
  name: z.string().trim().min(1, 'O nome é obrigatório'),
})

const updateDebitCardBodySchema = createDebitCardBodySchema.partial()

type CreateDebitCardBody = z.infer<typeof createDebitCardBodySchema>
type UpdateDebitCardBody = z.infer<typeof updateDebitCardBodySchema>

@Controller('/debit-cards')
export class DebitCardController {
  constructor(
    private readonly createDebitCard: CreateDebitCardUseCase,
    private readonly listDebitCards: ListDebitCardsUseCase,
    private readonly getDebitCard: GetDebitCardUseCase,
    private readonly updateDebitCard: UpdateDebitCardUseCase,
    private readonly archiveDebitCard: ArchiveDebitCardUseCase,
    private readonly unarchiveDebitCard: UnarchiveDebitCardUseCase,
    private readonly deleteDebitCard: DeleteDebitCardUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body(new ZodValidationPipe(createDebitCardBodySchema)) body: CreateDebitCardBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.createDebitCard.execute({ ...body, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { debitCard: DebitCardPresenter.toHTTP(result.value.debitCard) }
  }

  @Get()
  async list(@Query(new ZodValidationPipe(listSelectionQuerySchema)) query: ListSelectionQuery, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.listDebitCards.execute({ ...query, ownerId: currentUser.id })

    return { debitCards: result.value.debitCards.map(debitCard => DebitCardPresenter.toHTTP(debitCard)) }
  }

  @Get('/:debitCardId')
  async get(@Param('debitCardId', new ZodValidationPipe(debitCardIdParamSchema)) debitCardId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getDebitCard.execute({ debitCardId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { debitCard: DebitCardPresenter.toHTTP(result.value.debitCard) }
  }

  @Patch('/:debitCardId')
  async update(
    @Param('debitCardId', new ZodValidationPipe(debitCardIdParamSchema)) debitCardId: string,
    @Body(new ZodValidationPipe(updateDebitCardBodySchema)) body: UpdateDebitCardBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.updateDebitCard.execute({ ...body, debitCardId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { debitCard: DebitCardPresenter.toHTTP(result.value.debitCard) }
  }

  @Patch('/:debitCardId/archive')
  async archive(@Param('debitCardId', new ZodValidationPipe(debitCardIdParamSchema)) debitCardId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.archiveDebitCard.execute({ debitCardId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { debitCard: DebitCardPresenter.toHTTP(result.value.debitCard) }
  }

  @Patch('/:debitCardId/unarchive')
  async unarchive(@Param('debitCardId', new ZodValidationPipe(debitCardIdParamSchema)) debitCardId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.unarchiveDebitCard.execute({ debitCardId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { debitCard: DebitCardPresenter.toHTTP(result.value.debitCard) }
  }

  @Delete('/:debitCardId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('debitCardId', new ZodValidationPipe(debitCardIdParamSchema)) debitCardId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<void> {
    const result = await this.deleteDebitCard.execute({ debitCardId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }
}
