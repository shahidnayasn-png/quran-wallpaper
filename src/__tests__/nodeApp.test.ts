import fs from 'node:fs';
import type http from 'node:http';
import { Readable, Writable } from 'node:stream';
import sharp from 'sharp';
import { DEFAULT_WALLPAPER_STYLE, WALLPAPER_PRESETS } from '../constants/fonts.ts';
import { QuranDatabase } from '../database/sqliteDb.ts';
import { createQuranApp, type QuranAppInstance } from '../server.ts';
import { selectNextVerse, selectNonRepeatingAyahId } from '../services/verseEngine.ts';
import { renderQuranWallpaper } from '../services/wallpaperCompositor.ts';

async function invokeRoute(
  app: QuranAppInstance,
  method: string,
  url: string,
  body?: unknown
): Promise<{ status: number; headers: Record<string, string | string[]>; body: Buffer }> {
  const payload = body !== undefined ? Buffer.from(JSON.stringify(body), 'utf8') : null;
  const req = new Readable({
    read() {
      if (payload) this.push(payload);
      this.push(null);
    },
  }) as unknown as http.IncomingMessage;
  req.method = method;
  req.url = url;
  req.headers = { host: 'localhost' };

  const chunks: Buffer[] = [];
  let statusCode = 200;
  const headers: Record<string, string | string[]> = {};

  await new Promise<void>((resolve) => {
    const res = new Writable({
      write(chunk, _enc, cb) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        cb();
      },
    }) as unknown as http.ServerResponse;
    res.writeHead = ((code: number, hdrs?: Record<string, string | string[]>) => {
      statusCode = code;
      if (hdrs) Object.assign(headers, hdrs);
      return res;
    }) as http.ServerResponse['writeHead'];
    res.on('finish', () => resolve());

    void app.handleRequest(req, res);
  });

  return { status: statusCode, headers, body: Buffer.concat(chunks) };
}

describe('Verse Selection, Compositor & Node App Routes', () => {
  test('non-repeating selection avoids immediate current and recent ayahs', () => {
    const chosen = selectNonRepeatingAyahId([1, 2, 3, 4, 5], [1, 2, 3], 4, () => 0);
    expect(chosen).toBe(5);
  });

  test('renders a 1080x1920 Quran wallpaper JPEG with English typography', async () => {
    const db = new QuranDatabase(':memory:');
    db.initializeAndValidate();
    const wp = db.getAllWallpapers()[0];
    const ayah = db.getAyahByReference(94, 6)!;

    const rendered = await renderQuranWallpaper({
      wallpaper: wp,
      ayah,
      style: DEFAULT_WALLPAPER_STYLE,
      width: 1080,
      height: 1920,
      outputFilename: 'jest_render_test.jpg',
    });

    expect(fs.existsSync(rendered.outputPath)).toBe(true);
    const meta = await sharp(rendered.outputPath).metadata();
    expect(meta.width).toBe(1080);
    expect(meta.height).toBe(1920);

    fs.unlinkSync(rendered.outputPath);
    db.close();
  });

  test('provides all 6 required preset layouts', () => {
    expect(WALLPAPER_PRESETS.map((p) => p.id)).toEqual([
      'centered',
      'top-aligned',
      'bottom-aligned',
      'minimal',
      'elegant',
      'classic-islamic',
    ]);
  });

  test('serves HTML UI, REST API state, verse rotation, favorites, and wallpaper rendering', async () => {
    const app = await createQuranApp({
      dbPath: ':memory:',
      enableBackgroundWatchers: false,
    });

    try {
      const htmlRes = await invokeRoute(app, 'GET', '/');
      expect(htmlRes.status).toBe(200);
      expect(htmlRes.body.toString('utf8')).toContain('Quranic Moments');

      const stateRes = await invokeRoute(app, 'GET', '/api/state');
      expect(stateRes.status).toBe(200);
      const stateJson = JSON.parse(stateRes.body.toString('utf8')) as {
        surahs: unknown[];
        wallpapers: unknown[];
        currentAyah: { id: number; surahId: number; ayahNumber: number };
        validationReport: { isValid: boolean; ayahCount: number };
      };
      expect(stateJson.surahs.length).toBe(114);
      expect(stateJson.wallpapers.length).toBe(24);
      expect(stateJson.currentAyah.surahId).toBe(94);
      expect(stateJson.currentAyah.ayahNumber).toBe(6);
      expect(stateJson.validationReport.isValid).toBe(true);
      expect(stateJson.validationReport.ayahCount).toBe(6236);

      const favRes = await invokeRoute(app, 'POST', '/api/favorites/ayah', {
        ayahId: stateJson.currentAyah.id,
      });
      expect(favRes.status).toBe(200);
      const favJson = JSON.parse(favRes.body.toString('utf8')) as { favoriteAyahIds: number[] };
      expect(favJson.favoriteAyahIds).toContain(stateJson.currentAyah.id);

      const nextRes = await invokeRoute(app, 'POST', '/api/verse/next', { applyToWindows: false });
      expect(nextRes.status).toBe(200);
      const nextJson = JSON.parse(nextRes.body.toString('utf8')) as { currentAyah: { id: number } };
      expect(nextJson.currentAyah.id).toBeGreaterThan(0);

      const surahRes = await invokeRoute(app, 'GET', '/api/surahs/1');
      expect(surahRes.status).toBe(200);
      const surahJson = JSON.parse(surahRes.body.toString('utf8')) as { ayahs: unknown[] };
      expect(surahJson.ayahs.length).toBe(7);

      const renderRes = await invokeRoute(app, 'POST', '/api/wallpaper/render', {
        applyToWindows: false,
      });
      expect(renderRes.status).toBe(200);
      const renderJson = JSON.parse(renderRes.body.toString('utf8')) as {
        outputPath: string;
        width: number;
        height: number;
      };
      expect(fs.existsSync(renderJson.outputPath)).toBe(true);
      fs.unlinkSync(renderJson.outputPath);

      const nextDbVerse = selectNextVerse(app.db, { type: 'topic', topicId: 'patience' }, null, 10, false);
      expect(nextDbVerse).not.toBeNull();
    } finally {
      await app.close();
    }
  });
});
