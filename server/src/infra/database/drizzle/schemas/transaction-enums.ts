import { pgEnum } from 'drizzle-orm/pg-core'

export const transactionType = pgEnum('transaction_type', ['income', 'expense', 'transfer'])
export const transactionStatus = pgEnum('transaction_status', ['planned', 'settled'])
export const transactionOrigin = pgEnum('transaction_origin', ['manual', 'assistant', 'open_finance'])
