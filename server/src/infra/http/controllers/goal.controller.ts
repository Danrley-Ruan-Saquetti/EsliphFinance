import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common'
import { z } from 'zod'

import { CreateGoalUseCase } from '@domain/goal/application/use-cases/create-goal'
import { DeleteGoalUseCase } from '@domain/goal/application/use-cases/delete-goal'
import { EditGoalUseCase } from '@domain/goal/application/use-cases/edit-goal'
import { GetGoalUseCase } from '@domain/goal/application/use-cases/get-goal'
import { ListGoalsUseCase } from '@domain/goal/application/use-cases/list-goals'
import type { AuthenticatedUser } from '@infra/auth/authenticated-user'
import { CurrentUser } from '@infra/auth/current-user-decorator'
import { ZodValidationPipe } from '@infra/http/pipes/zod-validation-pipe'
import { GoalPresenter } from '@infra/http/presenters/goal-presenter'
import { localDateSchema } from '@infra/http/schemas/local-date-schema'
import { moneySchema } from '@infra/http/schemas/money-schema'

const goalIdParamSchema = z.uuid('A meta deve ser um identificador válido')

const createGoalBodySchema = z.object({
  accountId: z.uuid('A conta vinculada deve ser um identificador válido'),
  name: z.string().trim().min(1, 'O nome é obrigatório'),
  targetAmount: moneySchema,
  targetDate: localDateSchema.nullish(),
})

const editGoalBodySchema = createGoalBodySchema.partial()

type CreateGoalBody = z.infer<typeof createGoalBodySchema>
type EditGoalBody = z.infer<typeof editGoalBodySchema>

@Controller('/goals')
export class GoalController {
  constructor(
    private readonly createGoal: CreateGoalUseCase,
    private readonly listGoals: ListGoalsUseCase,
    private readonly getGoal: GetGoalUseCase,
    private readonly editGoal: EditGoalUseCase,
    private readonly deleteGoal: DeleteGoalUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body(new ZodValidationPipe(createGoalBodySchema)) body: CreateGoalBody, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.createGoal.execute({ ...body, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { goal: GoalPresenter.toHTTP(result.value.goal, result.value.progress) }
  }

  @Get()
  async list(@CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.listGoals.execute({ ownerId: currentUser.id })

    return { goals: result.value.goals.map(({ goal, progress }) => GoalPresenter.toHTTP(goal, progress)) }
  }

  @Get('/:goalId')
  async get(@Param('goalId', new ZodValidationPipe(goalIdParamSchema)) goalId: string, @CurrentUser() currentUser: AuthenticatedUser) {
    const result = await this.getGoal.execute({ goalId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { goal: GoalPresenter.toHTTP(result.value.goal, result.value.progress) }
  }

  @Patch('/:goalId')
  async edit(
    @Param('goalId', new ZodValidationPipe(goalIdParamSchema)) goalId: string,
    @Body(new ZodValidationPipe(editGoalBodySchema)) body: EditGoalBody,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    const result = await this.editGoal.execute({ ...body, goalId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }

    return { goal: GoalPresenter.toHTTP(result.value.goal, result.value.progress) }
  }

  @Delete('/:goalId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@Param('goalId', new ZodValidationPipe(goalIdParamSchema)) goalId: string, @CurrentUser() currentUser: AuthenticatedUser): Promise<void> {
    const result = await this.deleteGoal.execute({ goalId, ownerId: currentUser.id })

    if (result.isLeft()) {
      throw result.value
    }
  }
}
