import { z } from 'zod'

import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'

export const incomeOrExpenseTypeSchema = z.enum([TransactionType.Income, TransactionType.Expense], 'O tipo deve ser "income" ou "expense"')

export const transactionTypeSchema = z.enum(TransactionType, 'O tipo deve ser "income", "expense" ou "transfer"')
