package com.quranicmoments.wallpaper

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

class VerseRotationWorker(
  appContext: Context,
  params: WorkerParameters
) : CoroutineWorker(appContext, params) {

  override suspend fun doWork(): Result {
    return try {
      val store = WallpaperConfigStore(applicationContext)
      val config = store.loadConfig()
      if (!config.lockScreenEnabled) {
        return Result.success()
      }

      val dbReader = QuranDatabaseReader(applicationContext, config.databasePath)
      val shouldRotateVerse = config.verseChangeFrequency in setOf("every_30_min", "every_hour", "daily")
      val ayah = if (shouldRotateVerse) {
        dbReader.selectNextAyah(config, store)
      } else {
        dbReader.getAyahById(config.currentAyahId)
      } ?: return Result.retry()

      var targetWallpaper = config.wallpaperPath
      if (config.wallpaperChangeFrequency == "daily") {
        targetWallpaper = dbReader.selectNextDownloadedWallpaperPath(config.wallpaperPath)
          ?: config.wallpaperPath
      }

      val renderer = WallpaperBitmapRenderer(applicationContext)
      renderer.renderAndApply(
        wallpaperPath = targetWallpaper,
        ayah = ayah,
        style = config.style,
        destination = config.wallpaperDestination
      )

      store.updateCurrentVerseAndWallpaper(ayah.id, targetWallpaper, System.currentTimeMillis())
      QuranWallpaperModule.notifyVerseRotated(ayah.id, targetWallpaper)
      Result.success()
    } catch (_: Exception) {
      Result.retry()
    }
  }

  companion object {
    private const val WORK_NAME = "quranic_moments_periodic_verse_rotation"

    fun schedule(context: Context, frequency: String, wallpaperFrequency: String) {
      val manager = WorkManager.getInstance(context)
      val intervalMinutes = when (frequency) {
        "every_30_min" -> 30L
        "every_hour" -> 60L
        "daily" -> 24L * 60L
        else -> if (wallpaperFrequency == "daily") 24L * 60L else 0L
      }

      if (intervalMinutes <= 0L) {
        manager.cancelUniqueWork(WORK_NAME)
        return
      }

      val request = PeriodicWorkRequestBuilder<VerseRotationWorker>(
        intervalMinutes,
        TimeUnit.MINUTES
      ).build()

      manager.enqueueUniquePeriodicWork(
        WORK_NAME,
        ExistingPeriodicWorkPolicy.UPDATE,
        request
      )
    }

    fun cancel(context: Context) {
      WorkManager.getInstance(context).cancelUniqueWork(WORK_NAME)
    }
  }
}

