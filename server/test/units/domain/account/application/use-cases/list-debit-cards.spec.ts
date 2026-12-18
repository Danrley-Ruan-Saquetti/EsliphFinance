import { beforeEach, describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ListDebitCardsUseCase } from '@domain/account/application/use-cases/list-debit-cards'
import { InMemoryDebitCardsRepository } from '@infra/database/in-memory/in-memory-debit-cards-repository'
import { makeDebitCard } from '@tests/factories/make-debit-card'

let debitCardsRepository: InMemoryDebitCardsRepository
let sut: ListDebitCardsUseCase

describe('Listar cartões de débito', () => {
  beforeEach(() => {
    debitCardsRepository = new InMemoryDebitCardsRepository()
    sut = new ListDebitCardsUseCase(debitCardsRepository)
  })

  it('deve listar só os cartões de débito do usuário, por ordem de criação (RN-0010, RN-0011)', async () => {
    const ownerId = new UniqueEntityID('owner-a')

    await debitCardsRepository.create(makeDebitCard({ ownerId, name: 'Débito Inter', createdAt: new Date('2026-12-02T12:00:00Z') }))
    await debitCardsRepository.create(makeDebitCard({ ownerId: new UniqueEntityID('owner-b'), name: 'Débito C6' }))
    await debitCardsRepository.create(makeDebitCard({ ownerId, name: 'Débito Nubank', createdAt: new Date('2026-12-01T12:00:00Z') }))

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.debitCards.map(debitCard => debitCard.name)).toEqual(['Débito Nubank', 'Débito Inter'])
  })

  it('deve desempatar pelo id os cartões de débito criados no mesmo instante', async () => {
    const ownerId = new UniqueEntityID('owner-a')
    const createdAt = new Date('2026-12-01T12:00:00Z')

    await debitCardsRepository.create(makeDebitCard({ ownerId, name: 'B', createdAt }, new UniqueEntityID('card-b')))
    await debitCardsRepository.create(makeDebitCard({ ownerId, name: 'A', createdAt }, new UniqueEntityID('card-a')))

    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.debitCards.map(debitCard => debitCard.name)).toEqual(['A', 'B'])
  })

  it('deve responder a lista vazia quando o usuário não tem cartões de débito', async () => {
    const result = await sut.execute({ ownerId: 'owner-a' })

    expect(result.value.debitCards).toEqual([])
  })
})
