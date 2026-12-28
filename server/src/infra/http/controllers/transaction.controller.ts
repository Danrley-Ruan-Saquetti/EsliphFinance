import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common'
import { z } from 'zod'

import { LocalDate } from '@core/value-objects/local-date'
import { CreateTransactionUseCase } from '@domain/transaction/application/use-cases/create-transaction'
import { CreateTransferUseCase } from '@domain/transaction/application/use-cases/create-transfer'
import { DeleteTransactionUseCase } from '@domain/transaction/application/use-cases/delete-transaction'
import { EditTransactionUseCase } from '@domain/transaction/application/use-cases/edit-transaction'
import { GetTransactionUseCase } from '@domain/transaction/application/use-cases/get-transaction'
import { ListTransactionsUseCase } from '@domain/transaction/application/use-cases/list-transactions'
import { RevertTransactionUseCase } from '@domain/transaction/application/use-cases/revert-transaction'
import { SettleTransactionUseCase } from '@domain/transaction/application/use-cases/settle-transaction'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { TransactionPresenter } from '@infra/http/presenters/transaction-presenter'
import { localDateSchema } from '@infra/http/schemas/local-date-schema'
import { moneySchema } from '@infra/http/schemas/money-schema'
import { recurrenceSchema } from '@infra/http/schemas/recurrence-schema'
import { incomeOrExpenseTypeSchema, transactionTypeSchema } from '@infra/http/schemas/transaction-type-schema'

const MAX_LIST_INTERVAL_YEARS = 20

const transactionIdParamSchema = z.uuid('A transação deve ser um identificador válido')

const tagIdsSchema = z.array(z.uuid('A tag deve ser um identificador válido'), 'As tags devem ser uma lista de identificadores')

const createTransactionBodySchema = z.object({
  accountId: z.uuid('A conta deve ser um identificador válido'),
  categoryId: z.uuid('A categoria deve ser um identificador válido'),
  debitCardId: z.uuid('O cartão de débito deve ser um identificador válido').optional(),
  type: incomeOrExpenseTypeSchema,
  amount: moneySchema,
  description: z.string().trim().min(1, 'A descrição não pode ser vazia').optional(),
  date: localDateSchema,
  tagIds: tagIdsSchema.optional(),
  recurrence: recurrenceSchema.optional(),
})

const createTransferBodySchema = z.object({
  accountId: z.uuid('A conta de origem deve ser um identificador válido'),
  destinationAccountId: z.uuid('A conta de destino deve ser um identificador válido'),
  categoryId: z.never('A transferência não possui categoria').optional(),
  debitCardId: z.never('A transferência não possui cartão de débito').optional(),
  amount: moneySchema,
  description: z.string().trim().min(1, 'A descrição não pode ser vazia').optional(),
  date: localDateSchema,
  tagIds: tagIdsSchema.optional(),
  recurrence: recurrenceSchema.optional(),
})

const editTransactionBodySchema = z.object({
  accountId: z.uuid('A conta deve ser um identificador válido').optional(),
  destinationAccountId: z.uuid('A conta de destino deve ser um identificador válido').optional(),
  categoryId: z.uuid('A categoria deve ser um identificador válido').optional(),
  debitCardId: z.uuid('O cartão de débito deve ser um identificador válido').nullable().optional(),
  type: transactionTypeSchema.optional(),
  amount: moneySchema.optional(),
  description: z.string().trim().min(1, 'A descrição não pode ser vazia').nullable().optional(),
  date: localDateSchema.optional(),
  tagIds: tagIdsSchema.optional(),
})

const settleTransactionBodySchema = z
  .object({
    date: localDateSchema.optional(),
  })
  .default({})

type CreateTransactionBody = z.infer<typeof createTransactionBodySchema>
type CreateTransferBody = z.infer<typeof createTransferBodySchema>
type EditTransactionBody = z.infer<typeof editTransactionBodySchema>
type SettleTransactionBody = z.infer<typeof settleTransactionBodySchema>

const listTransactionsQuerySchema = z
  .object({
    from: localDateSchema,
    to: localDateSchema,
    accountId: z.uuid('A conta deve ser um identificador válido').optional(),
  })
  .refine(({ from, to }) => !to.isBefore(from), { message: 'A data final não pode ser anterior à data inicial', path: ['to'] })
  .refine(({ from, to }) => from.calendarMonthsUntil(to) <= MAX_LIST_INTERVAL_YEARS * LocalDate.MONTHS_IN_YEAR, {
    message: `O intervalo deve ter no máximo ${MAX_LIST_INTERVAL_YEARS} anos`,
    path: ['to'],
  })

type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>

@Controller('/transactions')
export class TransactionController {
  constructor(
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly getTransaction: GetTransactionUseCase,
    private readonly listTransactions: ListTransactionsUseCase,
    private readonly editTransaction: EditTransactionUseCase,
    private readonly deleteTransaction: DeleteTransactionUseCase,
    private readonly settleTransaction: SettleTransactionUseCase,
    private readonly revertTransaction: RevertTransactionUseCase,
    private readonly createTransfer: CreateTransferUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body(new ZodValidationPipe(createTransactionBodySchema)) body: CreateTransactionBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.createTransaction.execute({ ...body, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return TransactionController.createdBody(result.value)
  }

  @Post('/transfers')
  @HttpCode(HttpStatus.CREATED)
  async transfer(@Body(new ZodValidationPipe(createTransferBodySchema)) body: CreateTransferBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.createTransfer.execute({ ...body, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return TransactionController.createdBody(result.value)
  }

  @Get()
  async list(@Query(new ZodValidationPipe(listTransactionsQuerySchema)) query: ListTransactionsQuery, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.listTransactions.execute({ ...query, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { transactions: result.value.entries.map(entry => TransactionPresenter.listEntryToHTTP(entry)) }
  }

  @Get('/:transactionId')
  async get(@Param('transactionId', new ZodValidationPipe(transactionIdParamSchema)) transactionId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getTransaction.execute({ transactionId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { transaction: TransactionPresenter.toHTTP(result.value.transaction) }
  }

  @Patch('/:transactionId')
  async edit(
    @Param('transactionId', new ZodValidationPipe(transactionIdParamSchema)) transactionId: string,
    @Body(new ZodValidationPipe(editTransactionBodySchema)) body: EditTransactionBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.editTransaction.execute({ ...body, transactionId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { transaction: TransactionPresenter.toHTTP(result.value.transaction) }
  }

  @Patch('/:transactionId/settle')
  async settle(
    @Param('transactionId', new ZodValidationPipe(transactionIdParamSchema)) transactionId: string,
    @Body(new ZodValidationPipe(settleTransactionBodySchema)) body: SettleTransactionBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.settleTransaction.execute({ ...body, transactionId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { transaction: TransactionPresenter.toHTTP(result.value.transaction) }
  }

  @Patch('/:transactionId/revert')
  async revert(@Param('transactionId', new ZodValidationPipe(transactionIdParamSchema)) transactionId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.revertTransaction.execute({ transactionId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { transaction: TransactionPresenter.toHTTP(result.value.transaction) }
  }

  @Delete('/:transactionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('transactionId', new ZodValidationPipe(transactionIdParamSchema)) transactionId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<void> {
    const result = await this.deleteTransaction.execute({ transactionId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }

  private static createdBody({ transaction, installments }: { transaction: Transaction; installments: Transaction[] }) {
    return {
      transaction: TransactionPresenter.toHTTP(transaction),
      installments: installments.map(installment => TransactionPresenter.toHTTP(installment)),
    }
  }
}
