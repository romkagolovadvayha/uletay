package expo.modules.uletaystorereview

import android.app.Activity
import android.os.Build
import android.os.Handler
import android.os.Looper
import java.lang.ref.WeakReference
import ru.rustore.sdk.review.RuStoreReviewManagerFactory

internal class ReviewFlow {
  private val main = Handler(Looper.getMainLooper())
  private var pending: ((Boolean) -> Unit)? = null
  private var launched = false
  private val timeout = Runnable { finish(false) }

  private fun Activity?.canPresent() =
    this != null && !isFinishing && !isDestroyed && hasWindowFocus()

  fun request(activity: Activity?, result: (Boolean) -> Unit) {
    if (pending != null || Build.VERSION.SDK_INT < 26 || activity == null || !activity.canPresent()) {
      result(false)
      return
    }

    pending = result
    main.postDelayed(timeout, 10_000L)
    val origin = WeakReference(activity)
    withSdk {
      val manager = RuStoreReviewManagerFactory.create(activity.applicationContext)
      manager.requestReviewFlow()
        .addOnSuccessListener { info ->
          main.post {
            if (pending !== result) return@post
            if (!origin.get().canPresent()) {
              finish(false)
              return@post
            }
            // Opening the RuStore UI itself can put our activity in the background.
            launched = true
            main.removeCallbacks(timeout)
            main.postDelayed(timeout, 300_000L)
            withSdk {
              manager.launchReviewFlow(info)
                .addOnSuccessListener { complete(result, true) }
                .addOnFailureListener { complete(result, false) }
            }
          }
        }
        .addOnFailureListener { complete(result, false) }
    }
  }

  fun cancel(keepLaunched: Boolean = false) {
    if (Looper.myLooper() != main.looper) {
      main.post { cancel(keepLaunched) }
      return
    }
    if (!keepLaunched || !launched) finish(false)
  }

  private fun complete(result: (Boolean) -> Unit, success: Boolean) {
    main.post { if (pending === result) finish(success) }
  }

  private fun finish(success: Boolean) {
    val result = pending ?: return
    main.removeCallbacks(timeout)
    pending = null
    launched = false
    result(success)
  }

  private inline fun withSdk(block: () -> Unit) {
    try {
      block()
    } catch (_: Exception) {
      finish(false)
    } catch (_: LinkageError) {
      finish(false)
    }
  }
}
