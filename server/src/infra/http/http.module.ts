import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common'
import { APP_FILTER } from '@nestjs/core'

import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { Hasher } from '@domain/user/application/services/hasher'
import { RegisterUserUseCase } from '@domain/user/application/use-cases/register-user'
import { ClockModule } from '@infra/clock/clock.module'
import { CryptographyModule } from '@infra/cryptography/cryptography.module'
import { DatabaseModule } from '@infra/database/database.module'
import { HealthController } from '@infra/http/controllers/health.controller'
import { RegisterUserController } from '@infra/http/controllers/register-user.controller'
import { AllExceptionsFilter } from '@infra/http/filters/all-exceptions-filter'
import { CorsMiddleware } from '@infra/http/middlewares/cors-middleware'
import { HttpsRedirectMiddleware } from '@infra/http/middlewares/https-redirect-middleware'
import { RequestIdMiddleware } from '@infra/http/middlewares/request-id-middleware'
import { SecurityHeadersMiddleware } from '@infra/http/middlewares/security-headers-middleware'

@Module({
  imports: [ClockModule, CryptographyModule, DatabaseModule],
  controllers: [HealthController, RegisterUserController],
  providers: [
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      provide: RegisterUserUseCase,
      useFactory: (usersRepository: UsersRepository, hasher: Hasher) => new RegisterUserUseCase(usersRepository, hasher),
      inject: [UsersRepository, Hasher],
    },
  ],
})
export class HttpModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorsMiddleware, SecurityHeadersMiddleware, RequestIdMiddleware, HttpsRedirectMiddleware).forRoutes('*')
  }
}
