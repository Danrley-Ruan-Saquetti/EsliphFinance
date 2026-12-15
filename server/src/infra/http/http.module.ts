import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common'
import { APP_FILTER, APP_GUARD } from '@nestjs/core'

import { Clock } from '@core/clock'
import { RefreshTokensRepository } from '@domain/user/application/repositories/refresh-tokens-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { AccessTokenSigner } from '@domain/user/application/services/access-token-signer'
import { Hasher } from '@domain/user/application/services/hasher'
import { RefreshTokenGenerator } from '@domain/user/application/services/refresh-token-generator'
import { AuthenticateUserUseCase } from '@domain/user/application/use-cases/authenticate-user'
import { RegisterUserUseCase } from '@domain/user/application/use-cases/register-user'
import { JwtAuthGuard } from '@infra/auth/jwt-auth-guard'
import { ClockModule } from '@infra/clock/clock.module'
import { CryptographyModule } from '@infra/cryptography/cryptography.module'
import { DatabaseModule } from '@infra/database/database.module'
import { EnvService } from '@infra/env/env.service'
import { AuthenticateUserController } from '@infra/http/controllers/authenticate-user.controller'
import { HealthController } from '@infra/http/controllers/health.controller'
import { RegisterUserController } from '@infra/http/controllers/register-user.controller'
import { AllExceptionsFilter } from '@infra/http/filters/all-exceptions-filter'
import { CorsMiddleware } from '@infra/http/middlewares/cors-middleware'
import { HttpsRedirectMiddleware } from '@infra/http/middlewares/https-redirect-middleware'
import { RequestIdMiddleware } from '@infra/http/middlewares/request-id-middleware'
import { SecurityHeadersMiddleware } from '@infra/http/middlewares/security-headers-middleware'

@Module({
  imports: [ClockModule, CryptographyModule, DatabaseModule],
  controllers: [HealthController, RegisterUserController, AuthenticateUserController],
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
      provide: AuthenticateUserUseCase,
      useFactory: (
        usersRepository: UsersRepository,
        refreshTokensRepository: RefreshTokensRepository,
        hasher: Hasher,
        accessTokenSigner: AccessTokenSigner,
        refreshTokenGenerator: RefreshTokenGenerator,
        clock: Clock,
        envService: EnvService,
      ) =>
        new AuthenticateUserUseCase(usersRepository, refreshTokensRepository, hasher, accessTokenSigner, refreshTokenGenerator, clock, {
          accessTokenSeconds: envService.get('ACCESS_TOKEN_EXPIRES_IN_SECONDS'),
          refreshTokenSeconds: envService.get('REFRESH_TOKEN_EXPIRES_IN_SECONDS'),
        }),
      inject: [UsersRepository, RefreshTokensRepository, Hasher, AccessTokenSigner, RefreshTokenGenerator, Clock, EnvService],
    },
  ],
})
export class HttpModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorsMiddleware, SecurityHeadersMiddleware, RequestIdMiddleware, HttpsRedirectMiddleware).forRoutes('*')
  }
}
