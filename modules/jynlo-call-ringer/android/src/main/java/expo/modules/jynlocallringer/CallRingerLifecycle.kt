package expo.modules.jynlocallringer

import android.app.Activity
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import expo.modules.core.interfaces.ReactActivityLifecycleListener

/** Opened from a ringing call: show the app over the lock screen and wake the screen. */
object CallRingerLifecycle {
  @Volatile var showOverLockScreen = false

  fun apply(activity: Activity, on: Boolean) {
    activity.runOnUiThread {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
        activity.setShowWhenLocked(on)
        activity.setTurnScreenOn(on)
      } else {
        @Suppress("DEPRECATION")
        val flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
        if (on) activity.window.addFlags(flags) else activity.window.clearFlags(flags)
      }
    }
  }
}

class CallRingerActivityListener : ReactActivityLifecycleListener {
  override fun onCreate(activity: Activity?, savedInstanceState: Bundle?) {
    if (activity?.intent?.getBooleanExtra(JynloCallRingerModule.EXTRA_INCOMING, false) == true) {
      CallRingerLifecycle.showOverLockScreen = true
    }
    if (activity != null && CallRingerLifecycle.showOverLockScreen) CallRingerLifecycle.apply(activity, true)
  }

  override fun onNewIntent(intent: Intent?): Boolean {
    if (intent?.getBooleanExtra(JynloCallRingerModule.EXTRA_INCOMING, false) == true) {
      CallRingerLifecycle.showOverLockScreen = true
    }
    return false
  }

  override fun onResume(activity: Activity?) {
    if (activity != null && CallRingerLifecycle.showOverLockScreen) CallRingerLifecycle.apply(activity, true)
  }
}

