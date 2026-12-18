export type TransactionOutcome = 'committed' | 'rolled-back'

export class FakeTransactionHost {
  outcome?: TransactionOutcome

  async withTransaction<T>(work: () => Promise<T>): Promise<T> {
    try {
      const result = await work()

      this.outcome = 'committed'

      return result
    } catch (error) {
      this.outcome = 'rolled-back'

      throw error
    }
  }
}
