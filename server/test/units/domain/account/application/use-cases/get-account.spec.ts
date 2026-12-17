import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { GetAccountUseCase } from '@domain/account/application/use-cases/get-account'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { makeAccount } from '@tests/factories/make-account'

let accountsRepository: InMemoryAccountsRepository
let sut: GetAccountUseCase

describe('Consultar conta', () => {
  beforeEach(() => {
    accountsRepository = new InMemoryAccountsRepository()
    sut = new GetAccountUseCase(accountsRepository)
  })

  it('deve devolver a conta do próprio usuário (RN-0010)', async () => {
    const account = makeAccount({ ownerId: new UniqueEntityID('owner-a') })

    await accountsRepository.create(account)

    const result = await sut.execute({ accountId: account.id.toString(), ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(result.value).toEqual({ account })
  })

  it('deve responder ResourceNotFoundError quando a conta não existe', async () => {
    const result = await sut.execute({ accountId: new UniqueEntityID().toString(), ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })

  it('deve responder como inexistente a conta de outro usuário (RN-0010, RN-0011)', async () => {
    const account = makeAccount({ ownerId: new UniqueEntityID('owner-b') })

    await accountsRepository.create(account)

    const result = await sut.execute({ accountId: account.id.toString(), ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(ResourceNotFoundError)
  })
})
