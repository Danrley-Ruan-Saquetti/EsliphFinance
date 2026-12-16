import { z } from 'zod'

import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'

export const accountGroupTypeSchema = z.enum(AccountGroupType, 'O tipo deve ser "default" ou "credit_card"')
