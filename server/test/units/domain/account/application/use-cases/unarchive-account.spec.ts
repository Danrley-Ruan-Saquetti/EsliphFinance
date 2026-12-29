import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnarchiveAccountUseCase } from '@domain/account/application/use-cases/unarchive-account'
import { InMemoryAccountsRepository } from '@infra/database/in-memory/in-memory-accounts-repository'
import { makeAccount } from '@tests/factories/make-account'
import { RecordingUnitOfWork } from '@tests/fakes/recording-unit-of-work'

const ARCHIVED_AT = new Date('2026-12-28T12:00:00Z')
const ownerId = new UniqueEntityID('owner-a')
const accountId = new UniqueEntityID('account-1')

let accountsRepository: InMemoryAccountsRepository
let unitOfWork: RecordingUnitOfWork
let sut: UnarchiveAccountUseCase

describe('Desarquivar conta', () => {
  beforeEach(() => {
    accountsRepository = new InMemoryAccountsRepository()
    unitOfWork = new RecordingUnitOfWork()
    sut = new UnarchiveAccountUseCase(accountsRepository, unitOfWork)
  })

  it('deve desarquivar a conta arquivada do próprio usuário (RN-0106)', async () => {
    await accountsRepository.create(makeAccount({ ownerId, archivedAt: ARCHIVED_AT }, accountId))

    const result = await sut.execute({ accountId: 'account-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(accountsRepository.items[0].isArchived()).toBe(false)
    expect(unitOfWork.runs).toBe(1)
  })

  it('deve manter não arquivada a conta que não estava arquivada (RN-0106)', async () => {
    await accountsRepository.create(makeAccount({ ownerId }, accountId))

    const result = await sut.execute({ accountId: 'account-1', ownerId: 'owner-a' })

    expect(result.isRight()).toBe(true)
    expect(accountsRepository.items[0].isArchived()).toBe(false)
  })

  it('deve responder ResourceNotFoundError quando a conta não existe', async () => {
    const result = await sut.execute({ accountId: 'account-1', ownerId: 'owner-a' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
  })

  it('deve responder como inexistente a conta de outro usuário, sem desarquivá-la (RN-0010, RN-0011)', async () => {
    await accountsRepository.create(makeAccount({ ownerId, archivedAt: ARCHIVED_AT }, accountId))

    const result = await sut.execute({ accountId: 'account-1', ownerId: 'owner-b' })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }

    expect(accountsRepository.items[0].archivedAt).toEqual(ARCHIVED_AT)
  })
})
