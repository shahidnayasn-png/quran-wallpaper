package com.quranicmoments.wallpaper

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import kotlin.random.Random

data class NativeAyah(
  val id: Int,
  val surahId: Int,
  val ayahNumber: Int,
  val englishTranslation: String,
  val surahNameEnglish: String
)

class QuranDatabaseReader(private val context: Context, private val configuredPath: String) {

  private fun resolveDatabaseFile(): File? {
    if (configuredPath.isNotBlank()) {
      val cleaned = configuredPath.removePrefix("file://")
      val direct = File(cleaned)
      if (direct.exists()) return direct
    }
    val defaultExpoPath = File(context.filesDir, "SQLite/quranic_moments.db")
    if (defaultExpoPath.exists()) return defaultExpoPath
    val fallback = context.getDatabasePath("quranic_moments.db")
    if (fallback.exists()) return fallback
    return null
  }

  private fun openDb(): SQLiteDatabase? {
    val dbFile = resolveDatabaseFile() ?: return null
    return try {
      val db = SQLiteDatabase.openDatabase(
        dbFile.absolutePath,
        null,
        SQLiteDatabase.OPEN_READWRITE
      )
      db.enableWriteAheadLogging()
      db
    } catch (_: Exception) {
      null
    }
  }

  fun getAyahById(ayahId: Int): NativeAyah? {
    val db = openDb() ?: return null
    return db.use { database ->
      queryAyah(database, ayahId)
    }
  }

  fun selectNextAyah(config: NativeLockScreenConfig, store: WallpaperConfigStore): NativeAyah? {
    val db = openDb() ?: return null
    return db.use { database ->
      val recentIds = HashSet<Int>()
      database.rawQuery(
        "SELECT ayah_id FROM recent_verses ORDER BY displayed_at DESC LIMIT ?",
        arrayOf(config.recentAvoidCount.coerceAtLeast(1).toString())
      ).use { cursor ->
        while (cursor.moveToNext()) {
          recentIds.add(cursor.getInt(0))
        }
      }
      if (config.currentAyahId > 0) {
        recentIds.add(config.currentAyahId)
      }

      val candidateIds = loadCandidateIds(database, config, store)
      if (candidateIds.isEmpty()) return@use null

      var pool = candidateIds.filter { !recentIds.contains(it) }
      if (pool.isEmpty() && config.currentAyahId > 0) {
        pool = candidateIds.filter { it != config.currentAyahId }
      }
      if (pool.isEmpty()) {
        pool = candidateIds
      }

      val chosenId = pool[Random.nextInt(pool.size)]
      val ayah = queryAyah(database, chosenId) ?: return@use null

      val isoNow = isoTimestamp()
      database.beginTransaction()
      try {
        database.execSQL(
          "INSERT INTO recent_verses (ayah_id, displayed_at) VALUES (?, ?)",
          arrayOf<Any>(ayah.id, isoNow)
        )
        database.execSQL(
          "INSERT OR REPLACE INTO settings (setting_key, setting_value) VALUES (?, ?)",
          arrayOf<Any>("current_ayah_id", ayah.id.toString())
        )
        database.setTransactionSuccessful()
      } finally {
        database.endTransaction()
      }

      ayah
    }
  }

  fun selectNextDownloadedWallpaperPath(currentPath: String): String? {
    val db = openDb() ?: return null
    return db.use { database ->
      val paths = ArrayList<String>()
      database.rawQuery(
        "SELECT image_path FROM wallpapers WHERE is_downloaded = 1 AND image_path NOT LIKE 'bundled://%'",
        null
      ).use { cursor ->
        while (cursor.moveToNext()) {
          val p = cursor.getString(0)
          if (!p.isNullOrBlank()) {
            paths.add(p)
          }
        }
      }
      if (paths.isEmpty()) return@use null
      val filtered = paths.filter { it != currentPath }
      val pool = if (filtered.isNotEmpty()) filtered else paths
      pool[Random.nextInt(pool.size)]
    }
  }

  private fun loadCandidateIds(
    database: SQLiteDatabase,
    config: NativeLockScreenConfig,
    store: WallpaperConfigStore
  ): List<Int> {
    val ids = ArrayList<Int>()
    when (config.filterType) {
      "surah" -> {
        if (config.filterSurahId in 1..114) {
          database.rawQuery(
            "SELECT id FROM ayahs WHERE surah_id = ?",
            arrayOf(config.filterSurahId.toString())
          ).use { c ->
            while (c.moveToNext()) ids.add(c.getInt(0))
          }
        }
      }
      "favorites" -> {
        database.rawQuery("SELECT ayah_id FROM favorites", null).use { c ->
          while (c.moveToNext()) ids.add(c.getInt(0))
        }
      }
      "topic" -> {
        val refs = store.parseTopicRefs(config.topicAyahRefsJson)
        for ((surahId, ayahNum) in refs) {
          database.rawQuery(
            "SELECT id FROM ayahs WHERE surah_id = ? AND ayah_number = ? LIMIT 1",
            arrayOf(surahId.toString(), ayahNum.toString())
          ).use { c ->
            if (c.moveToFirst()) ids.add(c.getInt(0))
          }
        }
      }
    }
    if (ids.isEmpty()) {
      database.rawQuery("SELECT id FROM ayahs", null).use { c ->
        while (c.moveToNext()) ids.add(c.getInt(0))
      }
    }
    return ids
  }

  private fun queryAyah(database: SQLiteDatabase, ayahId: Int): NativeAyah? {
    database.rawQuery(
      """
      SELECT a.id, a.surah_id, a.ayah_number, a.english_translation, s.name_english
      FROM ayahs a
      JOIN surahs s ON a.surah_id = s.id
      WHERE a.id = ?
      LIMIT 1
      """.trimIndent(),
      arrayOf(ayahId.toString())
    ).use { c ->
      return if (c.moveToFirst()) {
        NativeAyah(
          id = c.getInt(0),
          surahId = c.getInt(1),
          ayahNumber = c.getInt(2),
          englishTranslation = c.getString(3),
          surahNameEnglish = c.getString(4)
        )
      } else null
    }
  }

  private fun isoTimestamp(): String {
    val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US)
    sdf.timeZone = TimeZone.getTimeZone("UTC")
    return sdf.format(Date())
  }
}
