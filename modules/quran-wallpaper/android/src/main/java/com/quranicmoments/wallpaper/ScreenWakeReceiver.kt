package com.quranicmoments.wallpaper

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class ScreenWakeReceiver : BroadcastReceiver() {

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

  override fun onReceive(context: Context, intent: Intent?) {
    val action = intent?.action ?: return
    if (action != Intent.ACTION_SCREEN_OFF && action != Intent.ACTION_SCREEN_ON) {
      return
    }

    val pendingResult = goAsync()
    scope.launch {
      try {
        val store = WallpaperConfigStore(context)
        val config = store.loadConfig()
        if (!config.lockScreenEnabled) return@launch
        if (config.verseChangeFrequency != "screen_wake") return@launch

        val now = System.currentTimeMillis()
        if (now - config.lastChangeTimestampMs < 2500L) {
          return@launch
        }

        if (action == Intent.ACTION_SCREEN_OFF || (action == Intent.ACTION_SCREEN_ON && now - config.lastChangeTimestampMs > 15000L)) {
          val dbReader = QuranDatabaseReader(context, config.databasePath)
          val nextAyah = dbReader.selectNextAyah(config, store) ?: return@launch

          var targetWallpaper = config.wallpaperPath
          if (config.wallpaperChangeFrequency == "screen_wake") {
            targetWallpaper = dbReader.selectNextDownloadedWallpaperPath(config.wallpaperPath)
              ?: config.wallpaperPath
          }

          val renderer = WallpaperBitmapRenderer(context)
          renderer.renderAndApply(
            wallpaperPath = targetWallpaper,
            ayah = nextAyah,
            style = config.style,
            destination = config.wallpaperDestination
          )

          store.updateCurrentVerseAndWallpaper(nextAyah.id, targetWallpaper, now)
          QuranWallpaperModule.notifyVerseRotated(nextAyah.id, targetWallpaper)
        }
      } catch (_: Exception) {
        // Resilient receiver
      } finally {
        pendingResult.finish()
      }
    }
  }
}
