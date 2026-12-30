import { z } from 'zod'

export const tagIdsSchema = z.array(z.uuid('A tag deve ser um identificador válido'), 'As tags devem ser uma lista de identificadores')
