package expo.modules.uletaystorereview

import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class UletayStoreReviewModule : Module() {
  private val flow = ReviewFlow()

  override fun definition() = ModuleDefinition {
    Name("UletayStoreReview")
    AsyncFunction("requestReview") { promise: Promise ->
      flow.request(appContext.currentActivity) { promise.resolve(it) }
    }.runOnQueue(Queues.MAIN)
    OnActivityEntersBackground { flow.cancel(keepLaunched = true) }
    OnActivityDestroys { flow.cancel() }
    OnDestroy { flow.cancel() }
  }
}
