import { Module } from '@nestjs/common'
import { ClsPluginTransactional } from '@nestjs-cls/transactional'
import { TransactionalAdapterDrizzleOrm } from '@nestjs-cls/transactional-adapter-drizzle-orm'
import { ClsModule } from 'nestjs-cls'

import { DatabaseModule } from '@infra/database/database.module'
import { DRIZZLE_CLIENT } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { EnvModule } from '@infra/env/env.module'
import { HttpModule } from '@infra/http/http.module'

@Module({
  imports: [
    ClsModule.forRoot({
      global: true,
      plugins: [
        new ClsPluginTransactional({
          imports: [DatabaseModule],
          adapter: new TransactionalAdapterDrizzleOrm({ drizzleInstanceToken: DRIZZLE_CLIENT }),
        }),
      ],
    }),
    EnvModule,
    DatabaseModule,
    HttpModule,
  ],
})
export class AppModule {}
