package com.quranicmoments.wallpaper

import android.app.WallpaperManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference

class QuranWallpaperModule : Module() {

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.AppContextLost()

  override fun definition() = ModuleDefinition {
    Name("QuranWallpaper")

    Events("onVerseRotated")

    OnCreate {
      activeModuleRef = WeakReference(this@QuranWallpaperModule)
    }

    OnDestroy {
      if (activeModuleRef?.get() === this@QuranWallpaperModule) {
        activeModuleRef = null
      }
    }

    Function("getCapabilities") {
      val wm = WallpaperManager.getInstance(context)
      val supportsLockScreen = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N
      val isSetAllowed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        wm.isSetWallpaperAllowed
      } else true
      val isSupported = wm.isWallpaperSupported
      val manufacturer = Build.MANUFACTURER ?: "Android"
      val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
      val ignoringBattery = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        pm?.isIgnoringBatteryOptimizations(context.packageName) ?: false
      } else true

      val limitationNote = buildLimitationNote(supportsLockScreen, isSetAllowed, isSupported, manufacturer)

      mapOf(
        "platform" to "android",
        "nativeModuleAvailable" to true,
        "supportsLockScreenDestination" to supportsLockScreen,
        "supportsScreenWakeReceiver" to true,
        "isSetWallpaperAllowed" to isSetAllowed,
        "isWallpaperSupported" to isSupported,
        "isIgnoringBatteryOptimizations" to ignoringBattery,
        "androidSdkInt" to Build.VERSION.SDK_INT,
        "manufacturer" to manufacturer,
        "limitationNote" to limitationNote
      )
    }

    AsyncFunction("syncConfig") { payload: Map<String, Any?> ->
      val store = WallpaperConfigStore(context)
      val prev = store.loadConfig()
      val updated = mergePayload(prev, payload)
      store.saveConfig(updated)

      if (updated.lockScreenEnabled) {
        if (updated.verseChangeFrequency == "screen_wake") {
          WallpaperService.start(context)
        } else {
          WallpaperService.stop(context)
        }
        VerseRotationWorker.schedule(
          context,
          updated.verseChangeFrequency,
          updated.wallpaperChangeFrequency
        )
      } else {
        WallpaperService.stop(context)
        VerseRotationWorker.cancel(context)
      }
      true
    }

    AsyncFunction("applyWallpaperNow") { payload: Map<String, Any?> ->
      val store = WallpaperConfigStore(context)
      val config = mergePayload(store.loadConfig(), payload)
      store.saveConfig(config)

      val ayahId = (payload["currentAyahId"] as? Number)?.toInt() ?: config.currentAyahId
      val dbReader = QuranDatabaseReader(context, config.databasePath)
      val ayah = dbReader.getAyahById(ayahId)
        ?: throw IllegalStateException("Ayah #$ayahId could not be loaded from offline SQLite database.")

      val renderer = WallpaperBitmapRenderer(context)
      val renderedUri = renderer.renderAndApply(
        wallpaperPath = config.wallpaperPath,
        ayah = ayah,
        style = config.style,
        destination = config.wallpaperDestination
      )

      store.updateCurrentVerseAndWallpaper(ayah.id, config.wallpaperPath, System.currentTimeMillis())

      if (config.lockScreenEnabled) {
        if (config.verseChangeFrequency == "screen_wake") {
          WallpaperService.start(context)
        }
        VerseRotationWorker.schedule(
          context,
          config.verseChangeFrequency,
          config.wallpaperChangeFrequency
        )
      }

      mapOf(
        "applied" to true,
        "renderedUri" to renderedUri,
        "ayahId" to ayah.id
      )
    }

    AsyncFunction("rotateVerseNow") {
      val store = WallpaperConfigStore(context)
      val config = store.loadConfig()
      val dbReader = QuranDatabaseReader(context, config.databasePath)
      val nextAyah = dbReader.selectNextAyah(config, store)
        ?: throw IllegalStateException("No Quran verse available in offline database.")

      val renderer = WallpaperBitmapRenderer(context)
      val renderedUri = renderer.renderAndApply(
        wallpaperPath = config.wallpaperPath,
        ayah = nextAyah,
        style = config.style,
        destination = config.wallpaperDestination
      )
      store.updateCurrentVerseAndWallpaper(nextAyah.id, config.wallpaperPath, System.currentTimeMillis())

      mapOf(
        "ayahId" to nextAyah.id,
        "renderedUri" to renderedUri
      )
    }

    Function("getSyncedNativeState") {
      val store = WallpaperConfigStore(context)
      val config = store.loadConfig()
      mapOf(
        "currentAyahId" to config.currentAyahId,
        "wallpaperPath" to config.wallpaperPath,
        "lastChangeTimestampMs" to config.lastChangeTimestampMs,
        "lockScreenEnabled" to config.lockScreenEnabled
      )
    }

    Function("openBatteryOptimizationSettings") {
      try {
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
          Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
        } else {
          Intent(Settings.ACTION_SETTINGS)
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        true
      } catch (_: Exception) {
        false
      }
    }

    Function("openAppNotificationSettings") {
      try {
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
            putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
          }
        } else {
          Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.parse("package:${context.packageName}")
          }
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        true
      } catch (_: Exception) {
        false
      }
    }

    Function("openWallpaperSettings") {
      try {
        val intent = Intent(Intent.ACTION_SET_WALLPAPER).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
        true
      } catch (_: Exception) {
        false
      }
    }
  }

  private fun mergePayload(
    prev: NativeLockScreenConfig,
    payload: Map<String, Any?>
  ): NativeLockScreenConfig {
    @Suppress("UNCHECKED_CAST")
    val styleMap = payload["style"] as? Map<String, Any?>
    val nextStyle = if (styleMap != null) {
      prev.style.copy(
        englishFontSize = (styleMap["englishFontSize"] as? Number)?.toFloat() ?: prev.style.englishFontSize,
        englishFont = (styleMap["englishFont"] as? String) ?: prev.style.englishFont,
        textColor = (styleMap["textColor"] as? String) ?: prev.style.textColor,
        textAlignment = (styleMap["textAlignment"] as? String) ?: prev.style.textAlignment,
        textPosition = (styleMap["textPosition"] as? String) ?: prev.style.textPosition,
        verticalOffsetPercent = (styleMap["verticalOffsetPercent"] as? Number)?.toFloat()
          ?: prev.style.verticalOffsetPercent,
        lineSpacing = (styleMap["lineSpacing"] as? Number)?.toFloat() ?: prev.style.lineSpacing,
        textBackgroundOpacity = (styleMap["textBackgroundOpacity"] as? Number)?.toFloat()
          ?: prev.style.textBackgroundOpacity,
        showReference = (styleMap["showReference"] as? Boolean) ?: prev.style.showReference,
        shadowEnabled = (styleMap["shadowEnabled"] as? Boolean) ?: prev.style.shadowEnabled
      )
    } else prev.style

    return prev.copy(
      lockScreenEnabled = (payload["lockScreenEnabled"] as? Boolean) ?: prev.lockScreenEnabled,
      verseChangeFrequency = (payload["verseChangeFrequency"] as? String) ?: prev.verseChangeFrequency,
      wallpaperChangeFrequency = (payload["wallpaperChangeFrequency"] as? String) ?: prev.wallpaperChangeFrequency,
      wallpaperDestination = (payload["wallpaperDestination"] as? String) ?: prev.wallpaperDestination,
      wallpaperPath = (payload["wallpaperPath"] as? String) ?: prev.wallpaperPath,
      databasePath = (payload["databasePath"] as? String) ?: prev.databasePath,
      filterType = (payload["filterType"] as? String) ?: prev.filterType,
      filterSurahId = (payload["filterSurahId"] as? Number)?.toInt() ?: prev.filterSurahId,
      topicAyahRefsJson = (payload["topicAyahRefsJson"] as? String) ?: prev.topicAyahRefsJson,
      recentAvoidCount = (payload["recentAvoidCount"] as? Number)?.toInt() ?: prev.recentAvoidCount,
      currentAyahId = (payload["currentAyahId"] as? Number)?.toInt() ?: prev.currentAyahId,
      style = nextStyle
    )
  }

  private fun buildLimitationNote(
    supportsLockScreen: Boolean,
    isSetAllowed: Boolean,
    isSupported: Boolean,
    manufacturer: String
  ): String? {
    if (!isSupported || !isSetAllowed) {
      return "This device or profile restricts programmatic wallpaper updates. You can still export customized wallpapers and set them manually."
    }
    if (!supportsLockScreen) {
      return "Android versions below 7.0 (API 24) do not support separate lock-screen wallpaper updates; updates apply to the system wallpaper instead."
    }
    val lower = manufacturer.lowercase()
    if (lower.contains("xiaomi") || lower.contains("redmi") || lower.contains("poco")) {
      return "Xiaomi/MIUI/HyperOS devices may reset or block background lock-screen wallpaper updates when Carousel or Battery Saver is active. Enable Autostart and disable Battery Restrictions in Settings."
    }
    if (lower.contains("oppo") || lower.contains("realme") || lower.contains("vivo")) {
      return "ColorOS/Funtouch devices may restrict background services after screen off. Allow background activity in Battery settings for reliable screen-wake updates."
    }
    return null
  }

  companion object {
    @Volatile
    private var activeModuleRef: WeakReference<QuranWallpaperModule>? = null

    fun notifyVerseRotated(ayahId: Int, wallpaperPath: String) {
      try {
        activeModuleRef?.get()?.sendEvent(
          "onVerseRotated",
          mapOf("ayahId" to ayahId, "wallpaperPath" to wallpaperPath)
        )
      } catch (_: Exception) {
        // React runtime may be detached in background
      }
    }
  }
}
