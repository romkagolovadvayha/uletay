package expo.modules.uletaystorereview

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Expo autolinks the same local module name in both Android builds.
class UletayStoreReviewModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("UletayStoreReview")
    AsyncFunction("requestReview") { -> false }
  }
}
