import { createApiModelBuilderService } from '../infrastructure/api-model-builder-adapter'
import { createOfflineModelBuilderService } from '../infrastructure/offline-model-builder-adapter'
import type { ModelBuilderApplicationService } from './model-builder-service'

export function createModelBuilderService(offline: boolean): ModelBuilderApplicationService {
  return offline ? createOfflineModelBuilderService() : createApiModelBuilderService()
}
