import { Controller, Get } from '@nestjs/common'

import { ListAccountGroupsUseCase } from '@domain/account/application/use-cases/list-account-groups'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { AccountGroupPresenter } from '@infra/http/presenters/account-group-presenter'

@Controller('/account-groups')
export class ListAccountGroupsController {
  constructor(private readonly listAccountGroups: ListAccountGroupsUseCase) {}

  @Get()
  async handle(@CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.listAccountGroups.execute({ ownerId: currentUser.id })

    return { accountGroups: result.value.accountGroups.map(accountGroup => AccountGroupPresenter.toHTTP(accountGroup)) }
  }
}
