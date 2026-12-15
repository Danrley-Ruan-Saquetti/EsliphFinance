import { Controller, Get } from '@nestjs/common'

import { GetProfileUseCase } from '@domain/user/application/use-cases/get-profile'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { UserPresenter } from '@infra/http/presenters/user-presenter'

@Controller('/me')
export class GetProfileController {
  constructor(private readonly getProfile: GetProfileUseCase) {}

  @Get()
  async handle(@CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getProfile.execute({ userId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { user: UserPresenter.toHTTP(result.value.user) }
  }
}
