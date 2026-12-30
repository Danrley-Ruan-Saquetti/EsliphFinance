import { Body, Controller, Delete, HttpCode, HttpStatus, Param, Patch, Query } from '@nestjs/common'
import { z } from 'zod'

import { LocalDate } from '@core/value-objects/local-date'
import { DeleteOccurrenceUseCase } from '@domain/transaction/application/use-cases/delete-occurrence'
import { EditOccurrenceUseCase } from '@domain/transaction/application/use-cases/edit-occurrence'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { TransactionPresenter } from '@infra/http/presenters/transaction-presenter'
import { deleteTransactionQuerySchema } from '@infra/http/schemas/delete-transaction-schema'
import type { DeleteTransactionQuery } from '@infra/http/schemas/delete-transaction-schema'
import { editTransactionBodySchema } from '@infra/http/schemas/edit-transaction-schema'
import type { EditTransactionBody } from '@infra/http/schemas/edit-transaction-schema'
import { localDateSchema } from '@infra/http/schemas/local-date-schema'

const recurrenceIdParamSchema = z.uuid('A repetição deve ser um identificador válido')

@Controller('/recurrences')
export class RecurrenceController {
  constructor(
    private readonly editOccurrence: EditOccurrenceUseCase,
    private readonly deleteOccurrence: DeleteOccurrenceUseCase,
  ) {}

  @Patch('/:recurrenceId/occurrences/:occurrenceDate')
  async edit(
    @Param('recurrenceId', new ZodValidationPipe(recurrenceIdParamSchema)) recurrenceId: string,
    @Param('occurrenceDate', new ZodValidationPipe(localDateSchema)) occurrenceDate: LocalDate,
    @Body(new ZodValidationPipe(editTransactionBodySchema)) body: EditTransactionBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.editOccurrence.execute({ ...body, recurrenceId, occurrenceDate, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { transaction: TransactionPresenter.listEntryToHTTP(result.value) }
  }

  @Delete('/:recurrenceId/occurrences/:occurrenceDate')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('recurrenceId', new ZodValidationPipe(recurrenceIdParamSchema)) recurrenceId: string,
    @Param('occurrenceDate', new ZodValidationPipe(localDateSchema)) occurrenceDate: LocalDate,
    @Query(new ZodValidationPipe(deleteTransactionQuerySchema)) query: DeleteTransactionQuery,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<void> {
    const result = await this.deleteOccurrence.execute({ ...query, recurrenceId, occurrenceDate, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }
}
