import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { getEnglishFontSpec } from '../constants/fonts.ts';
import {
  DOWNLOADED_WALLPAPERS_DIR,
  IMPORTED_WALLPAPERS_DIR,
  PROJECT_ROOT,
  RENDERED_WALLPAPERS_DIR,
} from '../database/sqliteDb.ts';
import type { Ayah, WallpaperItem, WallpaperStyleConfig } from '../types/index.ts';

export const FONTS_DIR = path.join(PROJECT_ROOT, 'src', 'assets', 'fonts');

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTextLines(text: string, maxCharsPerLine: number): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxCharsPerLine) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export interface RenderWallpaperOptions {
  wallpaper: WallpaperItem;
  ayah: Ayah;
  style: WallpaperStyleConfig;
  width?: number;
  height?: number;
  outputFilename?: string;
}

export async function renderQuranWallpaper(options: RenderWallpaperOptions): Promise<{
  outputPath: string;
  publicUrl: string;
  width: number;
  height: number;
}> {
  const width = options.width ?? 1080;
  const height = options.height ?? 1920;
  const { wallpaper, ayah, style } = options;

  const scale = width / 390;
  const englishFontSpec = getEnglishFontSpec(style.englishFont);

  const englishFontPx = Math.round(style.englishFontSize * scale);
  const refFontPx = Math.round(englishFontPx * 0.8);

  const boxPaddingX = Math.round(width * 0.065);
  const boxPaddingY = Math.round(height * 0.028);
  const marginX = Math.round(width * 0.08);
  const boxWidth = width - marginX * 2;
  const innerWidth = boxWidth - boxPaddingX * 2;

  const englishCharsPerLine = Math.max(22, Math.floor(innerWidth / (englishFontPx * 0.52)));
  const englishLines = wrapTextLines(ayah.englishTranslation, englishCharsPerLine);
  const surahName = ayah.surahNameEnglish ?? `Surah ${ayah.surahId}`;
  const refLine = `Surah ${surahName} ${ayah.surahId}:${ayah.ayahNumber}`;

  const englishLineHeight = Math.round(englishFontPx * style.lineSpacing);
  const gapEnRef = style.showReference ? Math.round(height * 0.018) : 0;

  const contentHeight =
    englishLines.length * englishLineHeight +
    gapEnRef +
    (style.showReference ? refFontPx * 1.3 : 0);

  const boxHeight = contentHeight + boxPaddingY * 2;

  let baseTop =
    style.textPosition === 'top'
      ? Math.round(height * 0.16)
      : style.textPosition === 'bottom'
      ? Math.round(height * 0.88 - boxHeight)
      : Math.round(height * 0.5 - boxHeight / 2);

  baseTop += Math.round((style.verticalOffsetPercent / 100) * height);
  const boxTop = Math.max(
    Math.round(height * 0.06),
    Math.min(height - boxHeight - Math.round(height * 0.05), baseTop)
  );

  const anchor =
    style.textAlignment === 'left'
      ? 'start'
      : style.textAlignment === 'right'
      ? 'end'
      : 'middle';
  const textX =
    style.textAlignment === 'left'
      ? marginX + boxPaddingX
      : style.textAlignment === 'right'
      ? marginX + boxWidth - boxPaddingX
      : Math.round(width / 2);

  const shadowFilter = style.shadowEnabled
    ? `<defs>
        <filter id="txtShadow" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#000000" flood-opacity="0.72"/>
        </filter>
      </defs>`
    : '';
  const filterAttr = style.shadowEnabled ? ' filter="url(#txtShadow)"' : '';

  let cursorY = boxTop + boxPaddingY + englishFontPx;
  const englishTextSvg = englishLines
    .map((line) => {
      const y = cursorY;
      cursorY += englishLineHeight;
      return `<text x="${textX}" y="${y}" text-anchor="${anchor}" font-family="${escapeXml(
        englishFontSpec.cssFamily
      )}" font-size="${englishFontPx}" fill="${escapeXml(style.textColor)}"${filterAttr}>${escapeXml(
        line
      )}</text>`;
    })
    .join('\n');

  let refSvg = '';
  if (style.showReference) {
    const refY = cursorY - englishLineHeight + gapEnRef + refFontPx;
    refSvg = `<text x="${textX}" y="${refY}" text-anchor="${anchor}" font-family="${escapeXml(
      englishFontSpec.cssFamily
    )}" font-weight="700" font-size="${refFontPx}" letter-spacing="1.2" fill="#E8C97F"${filterAttr}>${escapeXml(
      refLine
    )}</text>`;
  }

  const backdropAlpha = Math.max(0, Math.min(0.85, style.textBackgroundOpacity));
  const backdropRect =
    backdropAlpha > 0.01
      ? `<rect x="${marginX}" y="${boxTop}" width="${boxWidth}" height="${boxHeight}" rx="${Math.round(
          22 * scale
        )}" fill="rgba(7, 17, 13, ${backdropAlpha.toFixed(2)})" stroke="rgba(215, 176, 92, ${(
          backdropAlpha * 0.45
        ).toFixed(2)})" stroke-width="2"/>`
      : '';

  const overlaySvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    ${shadowFilter}
    <rect width="${width}" height="${height}" fill="rgba(4, 10, 8, 0.16)"/>
    ${backdropRect}
    ${englishTextSvg}
    ${refSvg}
  </svg>`;

  const fontFiles = [path.join(FONTS_DIR, englishFontSpec.fontFile)].filter((f) => fs.existsSync(f));

  const resvg = new Resvg(overlaySvg, {
    font: {
      fontFiles,
      loadSystemFonts: false,
    },
  });
  const overlayPng = resvg.render().asPng();

  let basePipeline: sharp.Sharp;
  if (fs.existsSync(wallpaper.imagePath)) {
    basePipeline = sharp(wallpaper.imagePath).resize(width, height, {
      fit: 'cover',
      position: 'centre',
    });
  } else {
    basePipeline = sharp({
      create: {
        width,
        height,
        channels: 3,
        background: { r: 9, g: 59, b: 42 },
      },
    });
  }

  fs.mkdirSync(RENDERED_WALLPAPERS_DIR, { recursive: true });
  const filename = options.outputFilename ?? `rendered_${ayah.surahId}_${ayah.ayahNumber}_${width}x${height}.jpg`;
  const outputPath = path.join(RENDERED_WALLPAPERS_DIR, filename);

  await basePipeline
    .composite([{ input: overlayPng, top: 0, left: 0 }])
    .jpeg({ quality: 92, mozjpeg: true })
    .toFile(outputPath);

  return {
    outputPath,
    publicUrl: `/data/rendered/${filename}`,
    width,
    height,
  };
}

export async function importUploadedWallpaper(params: {
  buffer: Buffer;
  originalName: string;
  wallpaperName: string;
  isFavorite: boolean;
  crop?: { left: number; top: number; width: number; height: number } | null;
}): Promise<WallpaperItem> {
  const ext = path.extname(params.originalName).toLowerCase();
  if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
    throw new Error('Unsupported image format. Only JPG, JPEG, PNG, and WebP are supported.');
  }

  fs.mkdirSync(IMPORTED_WALLPAPERS_DIR, { recursive: true });
  const id = `wp_imported_${Date.now()}`;
  const filename = `${id}.jpg`;
  const destPath = path.join(IMPORTED_WALLPAPERS_DIR, filename);

  let pipeline = sharp(params.buffer);
  const meta = await pipeline.metadata();

  if (
    params.crop &&
    meta.width &&
    meta.height &&
    params.crop.width > 10 &&
    params.crop.height > 10
  ) {
    const left = Math.max(0, Math.min(meta.width - 10, Math.round(params.crop.left)));
    const top = Math.max(0, Math.min(meta.height - 10, Math.round(params.crop.top)));
    const width = Math.max(10, Math.min(meta.width - left, Math.round(params.crop.width)));
    const height = Math.max(10, Math.min(meta.height - top, Math.round(params.crop.height)));
    pipeline = pipeline.extract({ left, top, width, height });
  }

  await pipeline
    .resize(1080, 1920, { fit: 'cover', position: 'centre' })
    .jpeg({ quality: 92, mozjpeg: true })
    .toFile(destPath);

  return {
    id,
    imagePath: destPath,
    publicUrl: `/data/wallpapers/imported/${filename}`,
    wallpaperName: params.wallpaperName.trim() || 'My Imported Wallpaper',
    wallpaperCategory: 'Imported',
    isFavorite: params.isFavorite,
    isImported: true,
    isDownloaded: true,
    filename,
    createdAt: new Date().toISOString(),
  };
}

export function copyBundledToDownloadedCache(wallpaper: WallpaperItem): string {
  fs.mkdirSync(DOWNLOADED_WALLPAPERS_DIR, { recursive: true });
  const dest = path.join(DOWNLOADED_WALLPAPERS_DIR, wallpaper.filename);
  if (!fs.existsSync(dest) && fs.existsSync(wallpaper.imagePath)) {
    fs.copyFileSync(wallpaper.imagePath, dest);
  }
  return dest;
}

export function getWallpaperStorageStats(): {
  importedCount: number;
  downloadedCount: number;
  renderedCount: number;
  totalBytes: number;
} {
  const scanDir = (dir: string) => {
    if (!fs.existsSync(dir)) return { count: 0, bytes: 0 };
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    let count = 0;
    let bytes = 0;
    for (const e of entries) {
      if (e.isFile()) {
        count++;
        bytes += fs.statSync(path.join(dir, e.name)).size;
      }
    }
    return { count, bytes };
  };

  const imp = scanDir(IMPORTED_WALLPAPERS_DIR);
  const dl = scanDir(DOWNLOADED_WALLPAPERS_DIR);
  const rnd = scanDir(RENDERED_WALLPAPERS_DIR);

  return {
    importedCount: imp.count,
    downloadedCount: dl.count,
    renderedCount: rnd.count,
    totalBytes: imp.bytes + dl.bytes + rnd.bytes,
  };
}

export function clearRenderedAndDownloadedCache(): void {
  for (const dir of [DOWNLOADED_WALLPAPERS_DIR, RENDERED_WALLPAPERS_DIR]) {
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir)) {
      const target = path.join(dir, entry);
      if (fs.statSync(target).isFile()) {
        fs.unlinkSync(target);
      }
    }
  }
}
