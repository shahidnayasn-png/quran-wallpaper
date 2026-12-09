package com.quranicmoments.wallpaper

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

data class NativeStyleConfig(
  val englishFontSize: Float = 18f,
  val englishFont: String = "lora",
  val textColor: String = "#F6F1E6",
  val textAlignment: String = "center",
  val textPosition: String = "center",
  val verticalOffsetPercent: Float = 0f,
  val lineSpacing: Float = 1.5f,
  val textBackgroundOpacity: Float = 0.36f,
  val showReference: Boolean = true,
  val shadowEnabled: Boolean = true
)

data class NativeLockScreenConfig(
  val lockScreenEnabled: Boolean = false,
  val verseChangeFrequency: String = "screen_wake",
  val wallpaperChangeFrequency: String = "fixed",
  val wallpaperDestination: String = "lock",
  val wallpaperPath: String = "",
  val databasePath: String = "",
  val filterType: String = "all",
  val filterSurahId: Int = 0,
  val topicAyahRefsJson: String = "[]",
  val recentAvoidCount: Int = 50,
  val currentAyahId: Int = 0,
  val lastChangeTimestampMs: Long = 0L,
  val style: NativeStyleConfig = NativeStyleConfig()
)

class WallpaperConfigStore(context: Context) {
  private val prefs: SharedPreferences =
    context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  fun saveConfig(config: NativeLockScreenConfig) {
    val json = JSONObject().apply {
      put("lockScreenEnabled", config.lockScreenEnabled)
      put("verseChangeFrequency", config.verseChangeFrequency)
      put("wallpaperChangeFrequency", config.wallpaperChangeFrequency)
      put("wallpaperDestination", config.wallpaperDestination)
      put("wallpaperPath", config.wallpaperPath)
      put("databasePath", config.databasePath)
      put("filterType", config.filterType)
      put("filterSurahId", config.filterSurahId)
      put("topicAyahRefsJson", config.topicAyahRefsJson)
      put("recentAvoidCount", config.recentAvoidCount)
      put("currentAyahId", config.currentAyahId)
      put("lastChangeTimestampMs", config.lastChangeTimestampMs)
      put("style", JSONObject().apply {
        put("englishFontSize", config.style.englishFontSize.toDouble())
        put("englishFont", config.style.englishFont)
        put("textColor", config.style.textColor)
        put("textAlignment", config.style.textAlignment)
        put("textPosition", config.style.textPosition)
        put("verticalOffsetPercent", config.style.verticalOffsetPercent.toDouble())
        put("lineSpacing", config.style.lineSpacing.toDouble())
        put("textBackgroundOpacity", config.style.textBackgroundOpacity.toDouble())
        put("showReference", config.style.showReference)
        put("shadowEnabled", config.style.shadowEnabled)
      })
    }
    prefs.edit().putString(KEY_CONFIG, json.toString()).apply()
  }

  fun loadConfig(): NativeLockScreenConfig {
    val raw = prefs.getString(KEY_CONFIG, null) ?: return NativeLockScreenConfig()
    return try {
      val obj = JSONObject(raw)
      val s = obj.optJSONObject("style") ?: JSONObject()
      NativeLockScreenConfig(
        lockScreenEnabled = obj.optBoolean("lockScreenEnabled", false),
        verseChangeFrequency = obj.optString("verseChangeFrequency", "screen_wake"),
        wallpaperChangeFrequency = obj.optString("wallpaperChangeFrequency", "fixed"),
        wallpaperDestination = obj.optString("wallpaperDestination", "lock"),
        wallpaperPath = obj.optString("wallpaperPath", ""),
        databasePath = obj.optString("databasePath", ""),
        filterType = obj.optString("filterType", "all"),
        filterSurahId = obj.optInt("filterSurahId", 0),
        topicAyahRefsJson = obj.optString("topicAyahRefsJson", "[]"),
        recentAvoidCount = obj.optInt("recentAvoidCount", 50),
        currentAyahId = obj.optInt("currentAyahId", 0),
        lastChangeTimestampMs = obj.optLong("lastChangeTimestampMs", 0L),
        style = NativeStyleConfig(
          englishFontSize = s.optDouble("englishFontSize", 18.0).toFloat(),
          englishFont = s.optString("englishFont", "lora"),
          textColor = s.optString("textColor", "#F6F1E6"),
          textAlignment = s.optString("textAlignment", "center"),
          textPosition = s.optString("textPosition", "center"),
          verticalOffsetPercent = s.optDouble("verticalOffsetPercent", 0.0).toFloat(),
          lineSpacing = s.optDouble("lineSpacing", 1.5).toFloat(),
          textBackgroundOpacity = s.optDouble("textBackgroundOpacity", 0.36).toFloat(),
          showReference = s.optBoolean("showReference", true),
          shadowEnabled = s.optBoolean("shadowEnabled", true)
        )
      )
    } catch (_: Exception) {
      NativeLockScreenConfig()
    }
  }

  fun updateCurrentVerseAndWallpaper(ayahId: Int, wallpaperPath: String?, timestampMs: Long) {
    val current = loadConfig()
    saveConfig(
      current.copy(
        currentAyahId = ayahId,
        wallpaperPath = wallpaperPath ?: current.wallpaperPath,
        lastChangeTimestampMs = timestampMs
      )
    )
  }

  fun parseTopicRefs(topicAyahRefsJson: String): List<Pair<Int, Int>> {
    return try {
      val arr = JSONArray(topicAyahRefsJson)
      val list = ArrayList<Pair<Int, Int>>(arr.length())
      for (i in 0 until arr.length()) {
        val item = arr.getJSONObject(i)
        list.add(item.getInt("surahId") to item.getInt("ayahNumber"))
      }
      list
    } catch (_: Exception) {
      emptyList()
    }
  }

  companion object {
    private const val PREFS_NAME = "quranic_moments_native_prefs"
    private const val KEY_CONFIG = "lock_screen_config"
  }
}
