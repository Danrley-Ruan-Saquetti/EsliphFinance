import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common'
import { z } from 'zod'

import { ArchiveAccountUseCase } from '@domain/account/application/use-cases/archive-account'
import { CreateAccountUseCase } from '@domain/account/application/use-cases/create-account'
import { DeleteAccountUseCase } from '@domain/account/application/use-cases/delete-account'
import { GetAccountUseCase } from '@domain/account/application/use-cases/get-account'
import { ListAccountsUseCase } from '@domain/account/application/use-cases/list-accounts'
import { UnarchiveAccountUseCase } from '@domain/account/application/use-cases/unarchive-account'
import { UpdateAccountUseCase } from '@domain/account/application/use-cases/update-account'
import { GetAvailableLimitUseCase } from '@domain/invoice/application/use-cases/get-available-limit'
import { EndAccountRecurrencesUseCase } from '@domain/transaction/application/use-cases/end-account-recurrences'
import { GetAccountBalanceUseCase } from '@domain/transaction/application/use-cases/get-account-balance'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { AccountPresenter } from '@infra/http/presenters/account-presenter'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'
import { creditCardDaySchema, creditCardLimitSchema } from '@infra/http/schemas/credit-card-terms-schema'
import { listSelectionQuerySchema, type ListSelectionQuery } from '@infra/http/schemas/list-selection-query-schema'
import { moneySchema } from '@infra/http/schemas/money-schema'
import { type RiskyActionBody, riskyActionBodySchema } from '@infra/http/schemas/risky-action-body-schema'

const accountIdParamSchema = z.uuid('A conta deve ser um identificador válido')
const groupIdSchema = z.uuid('O grupo deve ser um identificador válido')

const createAccountBodySchema = z.object({
  groupId: groupIdSchema,
  name: z.string().trim().min(1, 'O nome é obrigatório'),
  icon: z.string().trim().min(1, 'O ícone é obrigatório'),
  color: z.string().trim().min(1, 'A cor é obrigatória'),
  initialBalance: moneySchema.optional(),
  limit: creditCardLimitSchema.optional(),
  closingDay: creditCardDaySchema.optional(),
  dueDay: creditCardDaySchema.optional(),
})

const updateAccountBodySchema = createAccountBodySchema.partial()

type CreateAccountBody = z.infer<typeof createAccountBodySchema>
type UpdateAccountBody = z.infer<typeof updateAccountBodySchema>

@Controller('/accounts')
export class AccountController {
  constructor(
    private readonly createAccount: CreateAccountUseCase,
    private readonly listAccounts: ListAccountsUseCase,
    private readonly getAccount: GetAccountUseCase,
    private readonly updateAccount: UpdateAccountUseCase,
    private readonly getAccountBalance: GetAccountBalanceUseCase,
    private readonly getAccountAvailableLimit: GetAvailableLimitUseCase,
    private readonly archiveAccount: ArchiveAccountUseCase,
    private readonly unarchiveAccount: UnarchiveAccountUseCase,
    private readonly deleteAccount: DeleteAccountUseCase,
    private readonly endAccountRecurrences: EndAccountRecurrencesUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body(new ZodValidationPipe(createAccountBodySchema)) body: CreateAccountBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.createAccount.execute({ ...body, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { account: AccountPresenter.toHTTP(result.value.account) }
  }

  @Get()
  async list(@Query(new ZodValidationPipe(listSelectionQuerySchema)) query: ListSelectionQuery, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.listAccounts.execute({ ...query, ownerId: currentUser.id })

    return { accounts: result.value.accounts.map(account => AccountPresenter.toHTTP(account)) }
  }

  @Get('/:accountId')
  async get(@Param('accountId', new ZodValidationPipe(accountIdParamSchema)) accountId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getAccount.execute({ accountId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { account: AccountPresenter.toHTTP(result.value.account) }
  }

  @Patch('/:accountId')
  async update(
    @Param('accountId', new ZodValidationPipe(accountIdParamSchema)) accountId: string,
    @Body(new ZodValidationPipe(updateAccountBodySchema)) body: UpdateAccountBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.updateAccount.execute({ ...body, accountId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { account: AccountPresenter.toHTTP(result.value.account) }
  }

  @Patch('/:accountId/archive')
  async archive(@Param('accountId', new ZodValidationPipe(accountIdParamSchema)) accountId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.archiveAccount.execute({ accountId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { account: AccountPresenter.toHTTP(result.value.account) }
  }

  @Patch('/:accountId/unarchive')
  async unarchive(@Param('accountId', new ZodValidationPipe(accountIdParamSchema)) accountId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.unarchiveAccount.execute({ accountId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { account: AccountPresenter.toHTTP(result.value.account) }
  }

  @Delete('/:accountId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('accountId', new ZodValidationPipe(accountIdParamSchema)) accountId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<void> {
    const result = await this.deleteAccount.execute({ accountId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }

  @Get('/:accountId/balance')
  async getBalance(@Param('accountId', new ZodValidationPipe(accountIdParamSchema)) accountId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getAccountBalance.execute({ accountId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return {
      balance: MoneyPresenter.toHTTP(result.value.balance),
      projectedBalance: MoneyPresenter.toHTTP(result.value.projectedBalance),
    }
  }

  @Get('/:accountId/available-limit')
  async getAvailableLimit(
    @Param('accountId', new ZodValidationPipe(accountIdParamSchema)) accountId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.getAccountAvailableLimit.execute({ accountId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { availableLimit: MoneyPresenter.toHTTP(result.value.availableLimit) }
  }

  @Patch('/:accountId/end-recurrences')
  @HttpCode(HttpStatus.NO_CONTENT)
  async endRecurrences(
    @Param('accountId', new ZodValidationPipe(accountIdParamSchema)) accountId: string,
    @Body(new ZodValidationPipe(riskyActionBodySchema)) body: RiskyActionBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<void> {
    const result = await this.endAccountRecurrences.execute({ ...body, accountId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }
}
