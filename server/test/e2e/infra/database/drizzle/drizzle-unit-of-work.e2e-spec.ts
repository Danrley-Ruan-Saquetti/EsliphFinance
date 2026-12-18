import { INestApplication } from '@nestjs/common'
import { Test, TestingModule } from '@nestjs/testing'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { AppModule } from '@app.module'
import { left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'
import { cleanDatabase } from '@tests/database/clean-database'
import { makeAccountGroup } from '@tests/factories/make-account-group'
import { makeUser } from '@tests/factories/make-user'

describe('DrizzleUnitOfWork (e2e)', () => {
  let app: INestApplication
  let unitOfWork: UnitOfWork
  let usersRepository: UsersRepository
  let accountGroupsRepository: AccountGroupsRepository

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = moduleFixture.createNestApplication()
    await app.init()

    unitOfWork = app.get(UnitOfWork)
    usersRepository = app.get(UsersRepository)
    accountGroupsRepository = app.get(AccountGroupsRepository)
  })

  afterAll(async () => {
    await app.close()
  })

  beforeEach(async () => {
    await cleanDatabase(app)
  })

  it('deve gravar nas duas tabelas quando o trabalho devolve right', async () => {
    const user = makeUser()
    const accountGroup = makeAccountGroup({ ownerId: user.id })

    const result = await unitOfWork.run(async () => {
      await usersRepository.create(user)
      await accountGroupsRepository.create(accountGroup)

      return right(null)
    })

    expect(result.isRight()).toBe(true)
    expect(await usersRepository.findById(user.id.toString())).not.toBeNull()
    expect(await accountGroupsRepository.findById(accountGroup.id.toString())).not.toBeNull()
  })

  it('deve desfazer a gravação do primeiro repositório quando o segundo falha (RNF-0008)', async () => {
    const user = makeUser()
    const accountGroupOfMissingOwner = makeAccountGroup({ ownerId: new UniqueEntityID() })

    const result = unitOfWork.run(async () => {
      await usersRepository.create(user)
      await accountGroupsRepository.create(accountGroupOfMissingOwner)

      return right(null)
    })

    await expect(result).rejects.toThrow()
    expect(await usersRepository.findById(user.id.toString())).toBeNull()
  })

  it('deve desfazer a gravação e devolver o left quando o trabalho falha por regra de negócio (RNF-0008)', async () => {
    const user = makeUser()

    const result = await unitOfWork.run(async () => {
      await usersRepository.create(user)

      return left(new ResourceNotFoundError())
    })

    expect(result.isLeft()).toBe(true)
    if (result.isLeft()) {
      expect(result.value).toBeInstanceOf(ResourceNotFoundError)
    }
    expect(await usersRepository.findById(user.id.toString())).toBeNull()
  })

  it('deve desfazer a gravação e relançar a exceção quando o trabalho lança (RNF-0008)', async () => {
    const user = makeUser()
    const failure = new Error('falha inesperada')

    const result = unitOfWork.run(async () => {
      await usersRepository.create(user)

      throw failure
    })

    await expect(result).rejects.toBe(failure)
    expect(await usersRepository.findById(user.id.toString())).toBeNull()
  })

  it('deve manter a gravação do run externo quando um run interno devolve left', async () => {
    const user = makeUser()

    const result = await unitOfWork.run(async () => {
      await usersRepository.create(user)
      await unitOfWork.run(() => Promise.resolve(left(new ResourceNotFoundError())))

      return right(null)
    })

    expect(result.isRight()).toBe(true)
    expect(await usersRepository.findById(user.id.toString())).not.toBeNull()
  })
})
