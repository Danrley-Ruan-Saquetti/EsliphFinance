import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import request from 'supertest'
import { App } from 'supertest/types'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { cleanDatabase } from '@tests/database/clean-database'

describe('CategoryController (e2e)', () => {
  let app: INestApplication<App>
  let accessToken: string
  let otherAccessToken: string

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    // Sem a aplicação escutando, o supertest fecha o servidor ao fim de um pedido e derruba os simultâneos.
    await app.listen(0)
  })

  afterAll(async () => {
    await app.close()
  })

  async function authenticate(name: string, email: string): Promise<string> {
    await request(app.getHttpServer()).post('/users').send({ name, email, password: '12345678' })

    const session = await request(app.getHttpServer()).post('/sessions').send({ email, password: '12345678' })

    return session.body.accessToken
  }

  async function resetUsers(): Promise<void> {
    await cleanDatabase(app)

    accessToken = await authenticate('Ana', 'ana@example.com')
    otherAccessToken = await authenticate('Bia', 'bia@example.com')
  }

  async function createCategory(name: string): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/categories')
      .set('authorization', `Bearer ${accessToken}`)
      .send({ name, nature: 'expense', icon: 'utensils', color: '#ff8800' })

    return response.body.category.id
  }

  describe('Create category', () => {
    beforeAll(resetUsers)

    it('POST /categories cria a categoria e a subcategoria', async () => {
      const parent = await request(app.getHttpServer())
        .post('/categories')
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: 'Alimentação', nature: 'expense', icon: 'utensils', color: '#ff8800' })

      const subcategory = await request(app.getHttpServer())
        .post('/categories')
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: 'Mercado', nature: 'expense', icon: 'cart', color: '#00ff00', parentId: parent.body.category.id })

      expect(parent.statusCode).toBe(201)
      expect(parent.body.category).toMatchObject({ name: 'Alimentação', nature: 'expense', icon: 'utensils', color: '#ff8800', parentId: null })
      expect(subcategory.statusCode).toBe(201)
      expect(subcategory.body.category.parentId).toBe(parent.body.category.id)
    })

    it('POST /categories responde 409 quando o nome já existe no mesmo nível', async () => {
      const response = await request(app.getHttpServer())
        .post('/categories')
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: 'alimentação', nature: 'expense', icon: 'utensils', color: '#ff8800' })

      expect(response.statusCode).toBe(409)
      expect(response.body.code).toBe('CATEGORY_NAME_ALREADY_IN_USE')
    })

    it('POST /categories responde 422 quando a natureza é inválida', async () => {
      const response = await request(app.getHttpServer())
        .post('/categories')
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: 'Transferências', nature: 'transfer', icon: 'arrows', color: '#cccccc' })

      expect(response.statusCode).toBe(422)
    })

    it('POST /categories responde 401 sem token', async () => {
      const response = await request(app.getHttpServer()).post('/categories').send({ name: 'Lazer', nature: 'expense', icon: 'ball', color: '#cccccc' })

      expect(response.statusCode).toBe(401)
    })
  })

  describe('List categories', () => {
    beforeAll(async () => {
      await resetUsers()
      await createCategory('Alimentação')
    })

    it('GET /categories responde as categorias do usuário do token', async () => {
      const response = await request(app.getHttpServer()).get('/categories').set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.categories).toHaveLength(1)
      expect(response.body.categories[0]).toMatchObject({ name: 'Alimentação', nature: 'expense', parentId: null })
    })

    it('GET /categories responde 401 sem token', async () => {
      const response = await request(app.getHttpServer()).get('/categories')

      expect(response.statusCode).toBe(401)
    })

    it('GET /categories?selectable=true omite as categorias arquivadas, que seguem na listagem completa', async () => {
      const activeId = await createCategory('Em uso')
      const archivedId = await createCategory('Fora de uso')

      await request(app.getHttpServer()).patch(`/categories/${archivedId}/archive`).set('authorization', `Bearer ${accessToken}`)

      const selectable = await request(app.getHttpServer()).get('/categories?selectable=true').set('authorization', `Bearer ${accessToken}`)
      const everything = await request(app.getHttpServer()).get('/categories').set('authorization', `Bearer ${accessToken}`)

      expect(selectable.statusCode).toBe(200)
      expect(selectable.body.categories).not.toContainEqual(expect.objectContaining({ id: archivedId }))
      expect(selectable.body.categories).toContainEqual(expect.objectContaining({ id: activeId }))

      expect(everything.body.categories).toContainEqual(expect.objectContaining({ id: archivedId }))
    })

    it('GET /categories responde 422 para o filtro de seleção inválido', async () => {
      const response = await request(app.getHttpServer()).get('/categories?selectable=talvez').set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Get category', () => {
    let categoryId: string

    beforeAll(async () => {
      await resetUsers()

      categoryId = await createCategory('Alimentação')
    })

    it('GET /categories/:categoryId responde a categoria do usuário do token', async () => {
      const response = await request(app.getHttpServer()).get(`/categories/${categoryId}`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.category).toMatchObject({ id: categoryId, name: 'Alimentação' })
    })

    it('GET /categories/:categoryId responde 404 para a categoria de outro usuário', async () => {
      const response = await request(app.getHttpServer()).get(`/categories/${categoryId}`).set('authorization', `Bearer ${otherAccessToken}`)

      expect(response.statusCode).toBe(404)
    })

    it('GET /categories/:categoryId responde 422 quando o identificador é inválido', async () => {
      const response = await request(app.getHttpServer()).get('/categories/nao-e-uuid').set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Update category', () => {
    let parentId: string
    let categoryId: string

    beforeAll(async () => {
      await resetUsers()

      parentId = await createCategory('Alimentação')
      categoryId = await createCategory('Mercado')
    })

    it('PATCH /categories/:categoryId grava a alteração e a categoria pai', async () => {
      const response = await request(app.getHttpServer())
        .patch(`/categories/${categoryId}`)
        .set('authorization', `Bearer ${accessToken}`)
        .send({ name: 'Supermercado', parentId })

      const category = await request(app.getHttpServer()).get(`/categories/${categoryId}`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(category.body.category).toMatchObject({ name: 'Supermercado', parentId })
    })

    it('PATCH /categories/:categoryId responde 422 quando a natureza fica incompatível com a categoria pai', async () => {
      const response = await request(app.getHttpServer())
        .patch(`/categories/${categoryId}`)
        .set('authorization', `Bearer ${accessToken}`)
        .send({ nature: 'income' })

      expect(response.statusCode).toBe(422)
      expect(response.body.code).toBe('INCOMPATIBLE_CATEGORY_NATURE')
    })

    it('PATCH /categories/:categoryId responde 404 para a categoria de outro usuário', async () => {
      const response = await request(app.getHttpServer())
        .patch(`/categories/${categoryId}`)
        .set('authorization', `Bearer ${otherAccessToken}`)
        .send({ name: 'Invasão' })

      expect(response.statusCode).toBe(404)
    })

    it('PATCH /categories/:categoryId responde 422 quando o corpo é inválido', async () => {
      const response = await request(app.getHttpServer()).patch(`/categories/${categoryId}`).set('authorization', `Bearer ${accessToken}`).send({ name: '   ' })

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Archive category', () => {
    let categoryId: string

    beforeAll(async () => {
      await resetUsers()

      categoryId = await createCategory('Lazer')
    })

    it('PATCH /categories/:categoryId/archive arquiva a categoria e a mantém na consulta e na listagem', async () => {
      const response = await request(app.getHttpServer()).patch(`/categories/${categoryId}/archive`).set('authorization', `Bearer ${accessToken}`)

      const category = await request(app.getHttpServer()).get(`/categories/${categoryId}`).set('authorization', `Bearer ${accessToken}`)
      const list = await request(app.getHttpServer()).get('/categories').set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.category.archivedAt).toEqual(expect.any(String))
      expect(category.body.category.archivedAt).toBe(response.body.category.archivedAt)
      expect(list.body.categories).toEqual([expect.objectContaining({ id: categoryId, archivedAt: response.body.category.archivedAt })])
    })

    it('PATCH /categories/:categoryId/archive responde 404 para a categoria de outro usuário', async () => {
      const response = await request(app.getHttpServer()).patch(`/categories/${categoryId}/archive`).set('authorization', `Bearer ${otherAccessToken}`)

      expect(response.statusCode).toBe(404)
    })

    it('PATCH /categories/:categoryId/archive responde 422 quando o identificador é inválido', async () => {
      const response = await request(app.getHttpServer()).patch('/categories/invalid/archive').set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(422)
    })
  })

  describe('Unarchive category', () => {
    let categoryId: string

    beforeAll(async () => {
      await resetUsers()

      categoryId = await createCategory('Viagem')

      await request(app.getHttpServer()).patch(`/categories/${categoryId}/archive`).set('authorization', `Bearer ${accessToken}`)
    })

    it('PATCH /categories/:categoryId/unarchive desarquiva a categoria', async () => {
      const response = await request(app.getHttpServer()).patch(`/categories/${categoryId}/unarchive`).set('authorization', `Bearer ${accessToken}`)

      const category = await request(app.getHttpServer()).get(`/categories/${categoryId}`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(200)
      expect(response.body.category.archivedAt).toBeNull()
      expect(category.body.category.archivedAt).toBeNull()
    })

    it('PATCH /categories/:categoryId/unarchive responde 404 para a categoria de outro usuário', async () => {
      const response = await request(app.getHttpServer()).patch(`/categories/${categoryId}/unarchive`).set('authorization', `Bearer ${otherAccessToken}`)

      expect(response.statusCode).toBe(404)
    })
  })

  describe('Delete category', () => {
    let groupId: string
    let accountId: string

    beforeAll(async () => {
      await resetUsers()

      const group = await post('/account-groups', { name: 'Bancos', type: 'default' })

      groupId = group.body.accountGroup.id
      accountId = await createAccount('Nubank')
    })

    function post(path: string, body: object) {
      return request(app.getHttpServer()).post(path).set('authorization', `Bearer ${accessToken}`).send(body)
    }

    function remove(path: string, token = accessToken) {
      return request(app.getHttpServer()).delete(path).set('authorization', `Bearer ${token}`)
    }

    async function createAccount(name: string): Promise<string> {
      const response = await post('/accounts', { groupId, name, icon: 'bank', color: '#8a05be' })

      return response.body.account.id
    }

    it('DELETE /categories/:categoryId remove a categoria sem vínculos', async () => {
      const categoryId = await createCategory('Alimentação')

      const response = await remove(`/categories/${categoryId}`)
      const category = await request(app.getHttpServer()).get(`/categories/${categoryId}`).set('authorization', `Bearer ${accessToken}`)

      expect(response.statusCode).toBe(204)
      expect(category.statusCode).toBe(404)
    })

    it('DELETE /categories/:categoryId remove a categoria junto com a repetição sem ocorrências', async () => {
      const categoryId = await createCategory('Assinaturas')
      const recurrence = { type: 'standard', frequency: 'monthly', endDate: '2020-01-10' }
      const marked = await post('/transactions', { accountId, categoryId, type: 'expense', amount: 1000, date: '2020-01-10', recurrence })

      await remove(`/transactions/${marked.body.transaction.id}`)

      const response = await remove(`/categories/${categoryId}`)

      expect(marked.statusCode).toBe(201)
      expect(response.statusCode).toBe(204)
    })

    it('DELETE /categories/:categoryId responde 409 para cada vínculo, indicando o arquivamento', async () => {
      const categoryIds = {
        transaction: await createCategory('Transação'),
        recurrence: await createCategory('Repetição'),
        parent: await createCategory('Pai'),
        budget: await createCategory('Orçamento'),
      }
      const transaction = { accountId, type: 'expense', amount: 1000, date: '2020-01-10' }
      const recurrence = { type: 'standard', frequency: 'monthly' }
      const repeated = await post('/transactions', { ...transaction, categoryId: categoryIds.recurrence, recurrence })

      const links = [
        await remove(`/transactions/${repeated.body.transaction.id}`),
        await post('/transactions', { ...transaction, categoryId: categoryIds.transaction }),
        await post('/categories', { name: 'Filha', nature: 'expense', icon: 'cart', color: '#00ff00', parentId: categoryIds.parent }),
        await post('/budgets', { categoryId: categoryIds.budget, startMonth: '2026-01', limitAmount: 80000 }),
      ]

      const responses = await Promise.all(Object.values(categoryIds).map(categoryId => remove(`/categories/${categoryId}`)))

      expect(links.map(({ statusCode }) => statusCode)).toEqual([204, 201, 201, 201])
      expect(responses.map(({ statusCode, body }) => [statusCode, body.code, body.message])).toEqual(
        Array(4).fill([409, 'CATEGORY_HAS_LINKED_RECORDS', expect.stringContaining('ela pode ser arquivada')]),
      )
    })

    it('DELETE /categories/:categoryId responde 404 para a categoria de outro usuário', async () => {
      const categoryId = await createCategory('Viagem')

      const response = await remove(`/categories/${categoryId}`, otherAccessToken)

      expect(response.statusCode).toBe(404)
    })

    it('DELETE /categories/:categoryId responde 422 quando o identificador é inválido', async () => {
      const response = await remove('/categories/nao-e-uuid')

      expect(response.statusCode).toBe(422)
    })

    it('DELETE /categories/:categoryId simultâneo ao lançamento ou à troca de categoria deixa passar só um dos dois', async () => {
      const sourceCategoryId = await createCategory('Origem')
      const transaction = { type: 'expense', amount: 1000, date: '2020-01-10' }

      const races = await Promise.all(
        Array.from({ length: 10 }, async (_, index) => {
          const ownAccountId = await createAccount(`Conta ${index}`)
          const existing = await post('/transactions', { ...transaction, accountId: ownAccountId, categoryId: sourceCategoryId })

          return { accountId: ownAccountId, categoryId: await createCategory(`Disputada ${index}`), transactionId: existing.body.transaction.id }
        }),
      )

      const outcomes = await Promise.all(
        races.map(async ({ accountId: ownAccountId, categoryId, transactionId }, index) => {
          const entry =
            index % 2 === 0
              ? post('/transactions', { ...transaction, accountId: ownAccountId, categoryId })
              : request(app.getHttpServer()).patch(`/transactions/${transactionId}`).set('authorization', `Bearer ${accessToken}`).send({ categoryId })
          const [deleted, saved] = await Promise.all([remove(`/categories/${categoryId}`), entry])

          return [deleted.statusCode, saved.statusCode].join()
        }),
      )

      expect(['204,404', '409,201', '409,200']).toEqual(expect.arrayContaining([...new Set(outcomes)]))
    })
  })
})
