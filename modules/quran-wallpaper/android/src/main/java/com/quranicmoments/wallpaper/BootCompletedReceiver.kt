package com.quranicmoments.wallpaper

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootCompletedReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    val action = intent?.action ?: return
    if (
      action != Intent.ACTION_BOOT_COMPLETED &&
      action != "android.intent.action.QUICKBOOT_POWERON" &&
      action != Intent.ACTION_MY_PACKAGE_REPLACED
    ) {
      return
    }

    val store = WallpaperConfigStore(context)
    val config = store.loadConfig()
    if (!config.lockScreenEnabled) return

    if (config.verseChangeFrequency == "screen_wake") {
      WallpaperService.start(context)
    } else {
      VerseRotationWorker.schedule(
        context,
        config.verseChangeFrequency,
        config.wallpaperChangeFrequency
      )
    }
  }
}

