package com.quranicmoments.wallpaper

import android.app.WallpaperManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.text.Layout
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import android.util.DisplayMetrics
import android.view.WindowManager
import java.io.File
import java.io.FileOutputStream
import kotlin.math.max
import kotlin.math.roundToInt

class WallpaperBitmapRenderer(private val context: Context) {

  fun renderAndApply(
    wallpaperPath: String,
    ayah: NativeAyah,
    style: NativeStyleConfig,
    destination: String
  ): String {
    val bitmap = renderBitmap(wallpaperPath, ayah, style)
    val previewFile = File(context.filesDir, "current_rendered_wallpaper.jpg")
    FileOutputStream(previewFile).use { fos ->
      bitmap.compress(Bitmap.CompressFormat.JPEG, 92, fos)
    }

    val wallpaperManager = WallpaperManager.getInstance(context)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      val flags = when (destination) {
        "home" -> WallpaperManager.FLAG_SYSTEM
        "both" -> WallpaperManager.FLAG_LOCK or WallpaperManager.FLAG_SYSTEM
        else -> WallpaperManager.FLAG_LOCK
      }
      wallpaperManager.setBitmap(bitmap, null, true, flags)
    } else {
      @Suppress("DEPRECATION")
      wallpaperManager.setBitmap(bitmap)
    }

    if (!bitmap.isRecycled) {
      bitmap.recycle()
    }
    return Uri.fromFile(previewFile).toString()
  }

  fun renderBitmap(
    wallpaperPath: String,
    ayah: NativeAyah,
    style: NativeStyleConfig
  ): Bitmap {
    val (targetW, targetH) = resolveTargetResolution()
    val output = Bitmap.createBitmap(targetW, targetH, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(output)

    val bgBitmap = decodeScaledBackground(wallpaperPath, targetW, targetH)
    if (bgBitmap != null) {
      drawCenterCropped(canvas, bgBitmap, targetW, targetH)
      if (!bgBitmap.isRecycled) bgBitmap.recycle()
    } else {
      val fallbackPaint = Paint().apply {
        shader = LinearGradient(
          0f, 0f, 0f, targetH.toFloat(),
          Color.parseColor("#08241A"),
          Color.parseColor("#04120D"),
          Shader.TileMode.CLAMP
        )
      }
      canvas.drawRect(0f, 0f, targetW.toFloat(), targetH.toFloat(), fallbackPaint)
    }

    val scrimPaint = Paint().apply {
      color = Color.argb(42, 0, 0, 0)
    }
    canvas.drawRect(0f, 0f, targetW.toFloat(), targetH.toFloat(), scrimPaint)

    val densityScale = targetW / 390f
    val horizontalPadding = (targetW * 0.085f)
    val cardPaddingH = (targetW * 0.055f)
    val cardPaddingV = (targetH * 0.03f)
    val maxTextWidth = (targetW - (horizontalPadding * 2f) - (cardPaddingH * 2f)).roundToInt().coerceAtLeast(200)

    val englishTypeface = loadTypeface(englishAssetFor(style.englishFont))

    val alignment = when (style.textAlignment) {
      "left" -> Layout.Alignment.ALIGN_NORMAL
      "right" -> Layout.Alignment.ALIGN_OPPOSITE
      else -> Layout.Alignment.ALIGN_CENTER
    }

    val englishPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
      typeface = englishTypeface
      textSize = style.englishFontSize * densityScale
      color = safeParseColor(style.textColor, Color.parseColor("#F6F1E6"))
      if (style.shadowEnabled) {
        setShadowLayer(6f, 0f, 2f, Color.argb(175, 0, 0, 0))
      }
    }

    val refPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
      typeface = Typeface.create(englishTypeface, Typeface.BOLD)
      textSize = (style.englishFontSize * 0.82f) * densityScale
      color = Color.parseColor("#E6C372")
      letterSpacing = 0.06f
      if (style.shadowEnabled) {
        setShadowLayer(5f, 0f, 2f, Color.argb(170, 0, 0, 0))
      }
    }

    val englishLayout = buildStaticLayout(
      text = ayah.englishTranslation,
      paint = englishPaint,
      width = maxTextWidth,
      alignment = alignment,
      lineSpacingMult = style.lineSpacing.coerceIn(1.1f, 2.0f)
    )

    val refText = "Surah ${ayah.surahNameEnglish} ${ayah.surahId}:${ayah.ayahNumber}"
    val refLayout = if (style.showReference) {
      buildStaticLayout(
        text = refText,
        paint = refPaint,
        width = maxTextWidth,
        alignment = alignment,
        lineSpacingMult = 1.2f
      )
    } else null

    val gapEnRef = if (refLayout != null) targetH * 0.018f else 0f
    val totalContentHeight = englishLayout.height + gapEnRef + (refLayout?.height ?: 0)
    val boxHeight = totalContentHeight + cardPaddingV * 2f

    val baseTopY = when (style.textPosition) {
      "top" -> targetH * 0.24f
      "bottom" -> (targetH * 0.88f) - boxHeight
      else -> (targetH * 0.54f) - (boxHeight / 2f)
    }
    val offsetPx = (style.verticalOffsetPercent / 100f) * targetH
    val boxTop = (baseTopY + offsetPx).coerceIn(targetH * 0.14f, targetH - boxHeight - targetH * 0.06f)
    val boxRect = RectF(
      horizontalPadding,
      boxTop,
      targetW - horizontalPadding,
      boxTop + boxHeight
    )

    if (style.textBackgroundOpacity > 0.01f) {
      val boxAlpha = (style.textBackgroundOpacity.coerceIn(0f, 0.88f) * 255).roundToInt()
      val boxPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.argb(boxAlpha, 7, 17, 13)
      }
      val corner = 28f * densityScale
      canvas.drawRoundRect(boxRect, corner, corner, boxPaint)

      val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        this.style = Paint.Style.STROKE
        strokeWidth = 1.5f * densityScale
        color = Color.argb((boxAlpha * 0.45f).roundToInt(), 215, 176, 92)
      }
      canvas.drawRoundRect(boxRect, corner, corner, borderPaint)
    }

    var cursorY = boxRect.top + cardPaddingV
    val textLeft = boxRect.left + cardPaddingH

    canvas.save()
    canvas.translate(textLeft, cursorY)
    englishLayout.draw(canvas)
    canvas.restore()

    if (refLayout != null) {
      cursorY += englishLayout.height + gapEnRef
      canvas.save()
      canvas.translate(textLeft, cursorY)
      refLayout.draw(canvas)
      canvas.restore()
    }

    return output
  }

  private fun buildStaticLayout(
    text: CharSequence,
    paint: TextPaint,
    width: Int,
    alignment: Layout.Alignment,
    lineSpacingMult: Float
  ): StaticLayout {
    return StaticLayout.Builder.obtain(text, 0, text.length, paint, width)
      .setAlignment(alignment)
      .setLineSpacing(0f, lineSpacingMult)
      .setTextDirection(TextDirectionHeuristics.LTR)
      .setIncludePad(true)
      .build()
  }

  private fun resolveTargetResolution(): Pair<Int, Int> {
    val wm = context.getSystemService(Context.WINDOW_SERVICE) as? WindowManager
    val metrics = DisplayMetrics()
    @Suppress("DEPRECATION")
    wm?.defaultDisplay?.getRealMetrics(metrics)
    val w = if (metrics.widthPixels > 0) metrics.widthPixels else 1080
    val h = if (metrics.heightPixels > 0) metrics.heightPixels else 1920
    if (w > 1440) {
      val ratio = 1440f / w.toFloat()
      return 1440 to (h * ratio).roundToInt()
    }
    return w to h
  }

  private fun decodeScaledBackground(path: String, reqW: Int, reqH: Int): Bitmap? {
    if (path.isBlank() || path.startsWith("bundled://")) return null
    val cleaned = path.removePrefix("file://")
    val file = File(cleaned)
    if (!file.exists()) return null

    return try {
      val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeFile(file.absolutePath, opts)
      var inSampleSize = 1
      if (opts.outHeight > reqH || opts.outWidth > reqW) {
        val halfH = opts.outHeight / 2
        val halfW = opts.outWidth / 2
        while ((halfH / inSampleSize) >= reqH && (halfW / inSampleSize) >= reqW) {
          inSampleSize *= 2
        }
      }
      val decodeOpts = BitmapFactory.Options().apply {
        this.inSampleSize = inSampleSize
        inPreferredConfig = Bitmap.Config.ARGB_8888
      }
      BitmapFactory.decodeFile(file.absolutePath, decodeOpts)
    } catch (_: Exception) {
      null
    }
  }

  private fun drawCenterCropped(canvas: Canvas, src: Bitmap, targetW: Int, targetH: Int) {
    val scale = max(targetW.toFloat() / src.width, targetH.toFloat() / src.height)
    val scaledW = src.width * scale
    val scaledH = src.height * scale
    val left = (targetW - scaledW) / 2f
    val top = (targetH - scaledH) / 2f
    val destRect = RectF(left, top, left + scaledW, top + scaledH)
    canvas.drawBitmap(src, null, destRect, Paint(Paint.FILTER_BITMAP_FLAG))
  }

  private fun loadTypeface(assetPath: String): Typeface {
    return try {
      Typeface.createFromAsset(context.assets, assetPath)
    } catch (_: Exception) {
      Typeface.DEFAULT
    }
  }

  private fun englishAssetFor(id: String): String {
    return when (id) {
      "playfair" -> "fonts/PlayfairDisplay_400Regular.ttf"
      "inter" -> "fonts/Inter_400Regular.ttf"
      else -> "fonts/Lora_400Regular.ttf"
    }
  }

  private fun safeParseColor(hex: String, fallback: Int): Int {
    return try {
      Color.parseColor(hex)
    } catch (_: Exception) {
      fallback
    }
  }
}
