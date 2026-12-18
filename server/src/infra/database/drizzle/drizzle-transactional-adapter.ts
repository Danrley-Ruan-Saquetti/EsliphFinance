import { TransactionalAdapterDrizzleOrm } from '@nestjs-cls/transactional-adapter-drizzle-orm'

import { DrizzleService } from '@infra/database/drizzle/drizzle.service'

export const DRIZZLE_CLIENT = Symbol('DRIZZLE_CLIENT')

export type DrizzleTransactionalAdapter = TransactionalAdapterDrizzleOrm<DrizzleService['db']>
