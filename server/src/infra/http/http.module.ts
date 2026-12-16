import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common'
import { APP_FILTER, APP_GUARD } from '@nestjs/core'

import { Clock } from '@core/clock'
import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { CreateAccountGroupUseCase } from '@domain/account/application/use-cases/create-account-group'
import { DeleteAccountGroupUseCase } from '@domain/account/application/use-cases/delete-account-group'
import { GetAccountGroupUseCase } from '@domain/account/application/use-cases/get-account-group'
import { ListAccountGroupsUseCase } from '@domain/account/application/use-cases/list-account-groups'
import { UpdateAccountGroupUseCase } from '@domain/account/application/use-cases/update-account-group'
import { CategoriesRepository } from '@domain/category/application/repositories/categories-repository'
import { CreateCategoryUseCase } from '@domain/category/application/use-cases/create-category'
import { GetCategoryUseCase } from '@domain/category/application/use-cases/get-category'
import { ListCategoriesUseCase } from '@domain/category/application/use-cases/list-categories'
import { UpdateCategoryUseCase } from '@domain/category/application/use-cases/update-category'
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
import { CreateAccountGroupController } from '@infra/http/controllers/create-account-group.controller'
import { CreateCategoryController } from '@infra/http/controllers/create-category.controller'
import { CreateTagController } from '@infra/http/controllers/create-tag.controller'
import { DeleteAccountGroupController } from '@infra/http/controllers/delete-account-group.controller'
import { DeleteTagController } from '@infra/http/controllers/delete-tag.controller'
import { EditTagController } from '@infra/http/controllers/edit-tag.controller'
import { EndSessionController } from '@infra/http/controllers/end-session.controller'
import { GetAccountGroupController } from '@infra/http/controllers/get-account-group.controller'
import { GetCategoryController } from '@infra/http/controllers/get-category.controller'
import { GetProfileController } from '@infra/http/controllers/get-profile.controller'
import { GetTagController } from '@infra/http/controllers/get-tag.controller'
import { HealthController } from '@infra/http/controllers/health.controller'
import { ListAccountGroupsController } from '@infra/http/controllers/list-account-groups.controller'
import { ListCategoriesController } from '@infra/http/controllers/list-categories.controller'
import { ListTagsController } from '@infra/http/controllers/list-tags.controller'
import { RefreshSessionController } from '@infra/http/controllers/refresh-session.controller'
import { RegisterUserController } from '@infra/http/controllers/register-user.controller'
import { UpdateAccountGroupController } from '@infra/http/controllers/update-account-group.controller'
import { UpdateCategoryController } from '@infra/http/controllers/update-category.controller'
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
    CreateAccountGroupController,
    ListAccountGroupsController,
    GetAccountGroupController,
    UpdateAccountGroupController,
    DeleteAccountGroupController,
    CreateCategoryController,
    ListCategoriesController,
    GetCategoryController,
    UpdateCategoryController,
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
      provide: CreateAccountGroupUseCase,
      useFactory: (accountGroupsRepository: AccountGroupsRepository) => new CreateAccountGroupUseCase(accountGroupsRepository),
      inject: [AccountGroupsRepository],
    },
    {
      provide: ListAccountGroupsUseCase,
      useFactory: (accountGroupsRepository: AccountGroupsRepository) => new ListAccountGroupsUseCase(accountGroupsRepository),
      inject: [AccountGroupsRepository],
    },
    {
      provide: GetAccountGroupUseCase,
      useFactory: (accountGroupsRepository: AccountGroupsRepository) => new GetAccountGroupUseCase(accountGroupsRepository),
      inject: [AccountGroupsRepository],
    },
    {
      provide: UpdateAccountGroupUseCase,
      useFactory: (accountGroupsRepository: AccountGroupsRepository) => new UpdateAccountGroupUseCase(accountGroupsRepository),
      inject: [AccountGroupsRepository],
    },
    {
      provide: DeleteAccountGroupUseCase,
      useFactory: (accountGroupsRepository: AccountGroupsRepository) => new DeleteAccountGroupUseCase(accountGroupsRepository),
      inject: [AccountGroupsRepository],
    },
    {
      provide: CreateCategoryUseCase,
      useFactory: (categoriesRepository: CategoriesRepository) => new CreateCategoryUseCase(categoriesRepository),
      inject: [CategoriesRepository],
    },
    {
      provide: GetCategoryUseCase,
      useFactory: (categoriesRepository: CategoriesRepository) => new GetCategoryUseCase(categoriesRepository),
      inject: [CategoriesRepository],
    },
    {
      provide: ListCategoriesUseCase,
      useFactory: (categoriesRepository: CategoriesRepository) => new ListCategoriesUseCase(categoriesRepository),
      inject: [CategoriesRepository],
    },
    {
      provide: UpdateCategoryUseCase,
      useFactory: (categoriesRepository: CategoriesRepository) => new UpdateCategoryUseCase(categoriesRepository),
      inject: [CategoriesRepository],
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
