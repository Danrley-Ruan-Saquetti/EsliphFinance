import { z } from 'zod'

import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'

export const categoryNatureSchema = z.enum(CategoryNature, 'A natureza deve ser "income", "expense" ou "both"')
