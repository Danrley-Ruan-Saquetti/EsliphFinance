import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { RiskyAction } from '@core/risky-action'

export interface FakeRiskyActionRequest {
  recordId: string
}

export class FakeRiskyAction extends RiskyAction<FakeRiskyActionRequest, ResourceNotFoundError, { recordId: string }> {
  static readonly MISSING_RECORD_ID = 'missing-record'

  readonly executedRecordIds: string[] = []

  protected executeConfirmed({ recordId }: FakeRiskyActionRequest): Promise<Either<ResourceNotFoundError, { recordId: string }>> {
    if (recordId === FakeRiskyAction.MISSING_RECORD_ID) {
      return Promise.resolve(left(new ResourceNotFoundError()))
    }

    this.executedRecordIds.push(recordId)

    return Promise.resolve(right({ recordId }))
  }
}
