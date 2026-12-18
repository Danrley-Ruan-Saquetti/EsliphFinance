import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query } from '@nestjs/common'
import { z } from 'zod'

import { CreateTransactionUseCase } from '@domain/transaction/application/use-cases/create-transaction'
import { GetTransactionUseCase } from '@domain/transaction/application/use-cases/get-transaction'
import { ListTransactionsUseCase } from '@domain/transaction/application/use-cases/list-transactions'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { TransactionPresenter } from '@infra/http/presenters/transaction-presenter'
import { localDateSchema } from '@infra/http/schemas/local-date-schema'
import { moneySchema } from '@infra/http/schemas/money-schema'
import { incomeOrExpenseTypeSchema } from '@infra/http/schemas/transaction-type-schema'

const transactionIdParamSchema = z.uuid('A transação deve ser um identificador válido')

const createTransactionBodySchema = z.object({
  accountId: z.uuid('A conta deve ser um identificador válido'),
  categoryId: z.uuid('A categoria deve ser um identificador válido'),
  type: incomeOrExpenseTypeSchema,
  amount: moneySchema,
  description: z.string().trim().min(1, 'A descrição não pode ser vazia').optional(),
  date: localDateSchema,
})

type CreateTransactionBody = z.infer<typeof createTransactionBodySchema>

const listTransactionsQuerySchema = z
  .object({
    from: localDateSchema,
    to: localDateSchema,
    accountId: z.uuid('A conta deve ser um identificador válido').optional(),
  })
  .refine(({ from, to }) => !to.isBefore(from), { message: 'A data final não pode ser anterior à data inicial', path: ['to'] })

type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>

@Controller('/transactions')
export class TransactionController {
  constructor(
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly getTransaction: GetTransactionUseCase,
    private readonly listTransactions: ListTransactionsUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body(new ZodValidationPipe(createTransactionBodySchema)) body: CreateTransactionBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.createTransaction.execute({ ...body, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { transaction: TransactionPresenter.toHTTP(result.value.transaction) }
  }

  @Get()
  async list(@Query(new ZodValidationPipe(listTransactionsQuerySchema)) query: ListTransactionsQuery, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.listTransactions.execute({ ...query, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { transactions: result.value.transactions.map(transaction => TransactionPresenter.toHTTP(transaction)) }
  }

  @Get('/:transactionId')
  async get(@Param('transactionId', new ZodValidationPipe(transactionIdParamSchema)) transactionId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getTransaction.execute({ transactionId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { transaction: TransactionPresenter.toHTTP(result.value.transaction) }
  }
}
