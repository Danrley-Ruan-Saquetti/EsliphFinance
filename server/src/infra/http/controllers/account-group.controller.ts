import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common'
import { z } from 'zod'

import { CreateAccountGroupUseCase } from '@domain/account/application/use-cases/create-account-group'
import { DeleteAccountGroupUseCase } from '@domain/account/application/use-cases/delete-account-group'
import { GetAccountGroupUseCase } from '@domain/account/application/use-cases/get-account-group'
import { ListAccountGroupsUseCase } from '@domain/account/application/use-cases/list-account-groups'
import { UpdateAccountGroupUseCase } from '@domain/account/application/use-cases/update-account-group'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { AccountGroupPresenter } from '@infra/http/presenters/account-group-presenter'
import { accountGroupTypeSchema } from '@infra/http/schemas/account-group-type-schema'

const accountGroupIdParamSchema = z.uuid()

const createAccountGroupBodySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório'),
  type: accountGroupTypeSchema.optional(),
})

const updateAccountGroupBodySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório').optional(),
  type: accountGroupTypeSchema.optional(),
})

type CreateAccountGroupBody = z.infer<typeof createAccountGroupBodySchema>
type UpdateAccountGroupBody = z.infer<typeof updateAccountGroupBodySchema>

@Controller('/account-groups')
export class AccountGroupController {
  constructor(
    private readonly createAccountGroup: CreateAccountGroupUseCase,
    private readonly listAccountGroups: ListAccountGroupsUseCase,
    private readonly getAccountGroup: GetAccountGroupUseCase,
    private readonly updateAccountGroup: UpdateAccountGroupUseCase,
    private readonly deleteAccountGroup: DeleteAccountGroupUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body(new ZodValidationPipe(createAccountGroupBodySchema)) body: CreateAccountGroupBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.createAccountGroup.execute({ ...body, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { accountGroup: AccountGroupPresenter.toHTTP(result.value.accountGroup) }
  }

  @Get()
  async list(@CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.listAccountGroups.execute({ ownerId: currentUser.id })

    return { accountGroups: result.value.accountGroups.map(accountGroup => AccountGroupPresenter.toHTTP(accountGroup)) }
  }

  @Get('/:accountGroupId')
  async get(
    @Param('accountGroupId', new ZodValidationPipe(accountGroupIdParamSchema)) accountGroupId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.getAccountGroup.execute({ accountGroupId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { accountGroup: AccountGroupPresenter.toHTTP(result.value.accountGroup) }
  }

  @Patch('/:accountGroupId')
  async update(
    @Param('accountGroupId', new ZodValidationPipe(accountGroupIdParamSchema)) accountGroupId: string,
    @Body(new ZodValidationPipe(updateAccountGroupBodySchema)) body: UpdateAccountGroupBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.updateAccountGroup.execute({ ...body, accountGroupId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { accountGroup: AccountGroupPresenter.toHTTP(result.value.accountGroup) }
  }

  @Delete('/:accountGroupId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('accountGroupId', new ZodValidationPipe(accountGroupIdParamSchema)) accountGroupId: string,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<void> {
    const result = await this.deleteAccountGroup.execute({ accountGroupId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }
}
