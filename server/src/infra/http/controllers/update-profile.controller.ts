import { Body, Controller, Patch } from '@nestjs/common'
import { z } from 'zod'

import { UpdateProfileUseCase } from '@domain/user/application/use-cases/update-profile'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { UserPresenter } from '@infra/http/presenters/user-presenter'
import { timeZoneSchema } from '@infra/http/schemas/time-zone-schema'

const updateProfileBodySchema = z.object({
  name: z.string().trim().min(1, 'O nome é obrigatório').optional(),
  timeZone: timeZoneSchema.optional(),
  createPastTransactionsAsPlanned: z.boolean().optional(),
})

type UpdateProfileBody = z.infer<typeof updateProfileBodySchema>

@Controller('/me')
export class UpdateProfileController {
  constructor(private readonly updateProfile: UpdateProfileUseCase) {}

  @Patch()
  async handle(@Body(new ZodValidationPipe(updateProfileBodySchema)) body: UpdateProfileBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.updateProfile.execute({ ...body, userId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { user: UserPresenter.toHTTP(result.value.user) }
  }
}
