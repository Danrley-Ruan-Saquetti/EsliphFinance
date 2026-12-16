import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common'
import { APP_FILTER, APP_GUARD } from '@nestjs/core'

import { Clock } from '@core/clock'
import { TagsRepository } from '@domain/tag/application/repositories/tags-repository'
import { CreateTagUseCase } from '@domain/tag/application/use-cases/create-tag'
import { DeleteTagUseCase } from '@domain/tag/application/use-cases/delete-tag'
import { EditTagUseCase } from '@domain/tag/application/use-cases/edit-tag'
import { GetTagUseCase } from '@domain/tag/application/use-cases/get-tag'
import { ListTagsUseCase } from '@domain/tag/application/use-cases/list-tags'
import { RefreshTokensRepository } from '@domain/user/application/repositories/refresh-tokens-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { AccessTokenSigner } from '@domain/user/application/services/access-token-signer'
import { Hasher } from '@domain/user/application/services/hasher'
import { RefreshTokenGenerator } from '@domain/user/application/services/refresh-token-generator'
import { TokenPairIssuer } from '@domain/user/application/services/token-pair-issuer'
import { AuthenticateUserUseCase } from '@domain/user/application/use-cases/authenticate-user'
import { EndSessionUseCase } from '@domain/user/application/use-cases/end-session'
import { GetProfileUseCase } from '@domain/user/application/use-cases/get-profile'
import { RefreshSessionUseCase } from '@domain/user/application/use-cases/refresh-session'
import { RegisterUserUseCase } from '@domain/user/application/use-cases/register-user'
import { UpdateProfileUseCase } from '@domain/user/application/use-cases/update-profile'
import { JwtAuthGuard } from '@infra/auth/jwt-auth-guard'
import { ClockModule } from '@infra/clock/clock.module'
import { CryptographyModule } from '@infra/cryptography/cryptography.module'
import { DatabaseModule } from '@infra/database/database.module'
import { EnvService } from '@infra/env/env.service'
import { AuthenticateUserController } from '@infra/http/controllers/authenticate-user.controller'
import { CreateTagController } from '@infra/http/controllers/create-tag.controller'
import { DeleteTagController } from '@infra/http/controllers/delete-tag.controller'
import { EditTagController } from '@infra/http/controllers/edit-tag.controller'
import { EndSessionController } from '@infra/http/controllers/end-session.controller'
import { GetProfileController } from '@infra/http/controllers/get-profile.controller'
import { GetTagController } from '@infra/http/controllers/get-tag.controller'
import { HealthController } from '@infra/http/controllers/health.controller'
import { ListTagsController } from '@infra/http/controllers/list-tags.controller'
import { RefreshSessionController } from '@infra/http/controllers/refresh-session.controller'
import { RegisterUserController } from '@infra/http/controllers/register-user.controller'
import { UpdateProfileController } from '@infra/http/controllers/update-profile.controller'
import { AllExceptionsFilter } from '@infra/http/filters/all-exceptions-filter'
import { CorsMiddleware } from '@infra/http/middlewares/cors-middleware'
import { HttpsRedirectMiddleware } from '@infra/http/middlewares/https-redirect-middleware'
import { RequestIdMiddleware } from '@infra/http/middlewares/request-id-middleware'
import { SecurityHeadersMiddleware } from '@infra/http/middlewares/security-headers-middleware'

@Module({
  imports: [ClockModule, CryptographyModule, DatabaseModule],
  controllers: [
    HealthController,
    RegisterUserController,
    AuthenticateUserController,
    RefreshSessionController,
    EndSessionController,
    GetProfileController,
    UpdateProfileController,
    CreateTagController,
    ListTagsController,
    GetTagController,
    EditTagController,
    DeleteTagController,
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: RegisterUserUseCase,
      useFactory: (usersRepository: UsersRepository, hasher: Hasher) => new RegisterUserUseCase(usersRepository, hasher),
      inject: [UsersRepository, Hasher],
    },
    {
      provide: TokenPairIssuer,
      useFactory: (
        refreshTokensRepository: RefreshTokensRepository,
        accessTokenSigner: AccessTokenSigner,
        refreshTokenGenerator: RefreshTokenGenerator,
        clock: Clock,
        envService: EnvService,
      ) =>
        new TokenPairIssuer(refreshTokensRepository, accessTokenSigner, refreshTokenGenerator, clock, {
          accessTokenSeconds: envService.get('ACCESS_TOKEN_EXPIRES_IN_SECONDS'),
          refreshTokenSeconds: envService.get('REFRESH_TOKEN_EXPIRES_IN_SECONDS'),
        }),
      inject: [RefreshTokensRepository, AccessTokenSigner, RefreshTokenGenerator, Clock, EnvService],
    },
    {
      provide: AuthenticateUserUseCase,
      useFactory: (usersRepository: UsersRepository, hasher: Hasher, tokenPairIssuer: TokenPairIssuer) =>
        new AuthenticateUserUseCase(usersRepository, hasher, tokenPairIssuer),
      inject: [UsersRepository, Hasher, TokenPairIssuer],
    },
    {
      provide: RefreshSessionUseCase,
      useFactory: (
        refreshTokensRepository: RefreshTokensRepository,
        usersRepository: UsersRepository,
        refreshTokenGenerator: RefreshTokenGenerator,
        tokenPairIssuer: TokenPairIssuer,
        clock: Clock,
      ) => new RefreshSessionUseCase(refreshTokensRepository, usersRepository, refreshTokenGenerator, tokenPairIssuer, clock),
      inject: [RefreshTokensRepository, UsersRepository, RefreshTokenGenerator, TokenPairIssuer, Clock],
    },
    {
      provide: EndSessionUseCase,
      useFactory: (refreshTokensRepository: RefreshTokensRepository, refreshTokenGenerator: RefreshTokenGenerator) =>
        new EndSessionUseCase(refreshTokensRepository, refreshTokenGenerator),
      inject: [RefreshTokensRepository, RefreshTokenGenerator],
    },
    {
      provide: GetProfileUseCase,
      useFactory: (usersRepository: UsersRepository) => new GetProfileUseCase(usersRepository),
      inject: [UsersRepository],
    },
    {
      provide: UpdateProfileUseCase,
      useFactory: (usersRepository: UsersRepository) => new UpdateProfileUseCase(usersRepository),
      inject: [UsersRepository],
    },
    {
      provide: CreateTagUseCase,
      useFactory: (tagsRepository: TagsRepository) => new CreateTagUseCase(tagsRepository),
      inject: [TagsRepository],
    },
    {
      provide: ListTagsUseCase,
      useFactory: (tagsRepository: TagsRepository) => new ListTagsUseCase(tagsRepository),
      inject: [TagsRepository],
    },
    {
      provide: GetTagUseCase,
      useFactory: (tagsRepository: TagsRepository) => new GetTagUseCase(tagsRepository),
      inject: [TagsRepository],
    },
    {
      provide: EditTagUseCase,
      useFactory: (tagsRepository: TagsRepository) => new EditTagUseCase(tagsRepository),
      inject: [TagsRepository],
    },
    {
      provide: DeleteTagUseCase,
      useFactory: (tagsRepository: TagsRepository) => new DeleteTagUseCase(tagsRepository),
      inject: [TagsRepository],
    },
  ],
})
export class HttpModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorsMiddleware, SecurityHeadersMiddleware, RequestIdMiddleware, HttpsRedirectMiddleware).forRoutes('*')
  }
}
