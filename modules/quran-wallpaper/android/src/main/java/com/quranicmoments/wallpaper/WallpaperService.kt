package com.quranicmoments.wallpaper

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

class WallpaperService : Service() {

  private var screenWakeReceiver: ScreenWakeReceiver? = null

  override fun onCreate() {
    super.onCreate()
    createServiceNotificationChannel()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      unregisterWakeReceiver()
      stopForeground(STOP_FOREGROUND_REMOVE)
      stopSelf()
      return START_NOT_STICKY
    }

    val store = WallpaperConfigStore(this)
    val config = store.loadConfig()
    if (!config.lockScreenEnabled || config.verseChangeFrequency != "screen_wake") {
      unregisterWakeReceiver()
      stopForeground(STOP_FOREGROUND_REMOVE)
      stopSelf()
      return START_NOT_STICKY
    }

    val notification = buildServiceNotification()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(
        NOTIFICATION_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
      )
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }

    registerWakeReceiver()
    return START_STICKY
  }

  override fun onDestroy() {
    unregisterWakeReceiver()
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  private fun registerWakeReceiver() {
    if (screenWakeReceiver != null) return
    val receiver = ScreenWakeReceiver()
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_SCREEN_OFF)
      addAction(Intent.ACTION_SCREEN_ON)
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
    } else {
      registerReceiver(receiver, filter)
    }
    screenWakeReceiver = receiver
  }

  private fun unregisterWakeReceiver() {
    screenWakeReceiver?.let {
      try {
        unregisterReceiver(it)
      } catch (_: IllegalArgumentException) {
        // Already unregistered
      }
    }
    screenWakeReceiver = null
  }

  private fun createServiceNotificationChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val manager = getSystemService(NotificationManager::class.java)
      val channel = NotificationChannel(
        CHANNEL_ID,
        "Quran Lock Screen Service",
        NotificationManager.IMPORTANCE_MIN
      ).apply {
        description = "Keeps Quranic Moments ready to refresh lock-screen verses when your screen wakes"
        setShowBadge(false)
        setSound(null, null)
      }
      manager.createNotificationChannel(channel)
    }
  }

  private fun buildServiceNotification(): Notification {
    val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
    val pendingIntent = PendingIntent.getActivity(
      this,
      0,
      launchIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setContentTitle("Quranic Moments Active")
      .setContentText("Refreshing lock-screen verses on screen wake")
      .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
      .setOngoing(true)
      .setSilent(true)
      .setPriority(NotificationCompat.PRIORITY_MIN)
      .setContentIntent(pendingIntent)
      .build()
  }

  companion object {
    const val CHANNEL_ID = "quranic_moments_lockscreen_service"
    const val NOTIFICATION_ID = 4109
    const val ACTION_START = "com.quranicmoments.wallpaper.ACTION_START"
    const val ACTION_STOP = "com.quranicmoments.wallpaper.ACTION_STOP"

    fun start(context: Context) {
      val intent = Intent(context, WallpaperService::class.java).apply {
        action = ACTION_START
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(intent)
      } else {
        context.startService(intent)
      }
    }

    fun stop(context: Context) {
      val intent = Intent(context, WallpaperService::class.java).apply {
        action = ACTION_STOP
      }
      context.stopService(intent)
    }
  }
}

