import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_WALLPAPER_STYLE, WALLPAPER_PRESETS } from './constants/fonts.ts';
import { CURATED_TOPIC_ATTRIBUTION, TOPIC_CATEGORIES } from './constants/topics.ts';
import { WALLPAPER_CATEGORIES } from './constants/wallpapers.ts';
import {
  BUNDLED_WALLPAPERS_DIR,
  DATA_DIR,
  DEFAULT_DB_PATH,
  PROJECT_ROOT,
  QuranDatabase,
} from './database/sqliteDb.ts';
import { selectManualVerse, selectNextVerse } from './services/verseEngine.ts';
import {
  clearRenderedAndDownloadedCache,
  copyBundledToDownloadedCache,
  FONTS_DIR,
  getWallpaperStorageStats,
  importUploadedWallpaper,
  renderQuranWallpaper,
} from './services/wallpaperCompositor.ts';
import {
  applyWindowsWallpaper,
  detectSystemCapabilities,
  WindowsSessionWatcher,
} from './services/windowsWallpaper.ts';
import type {
  AppSettings,
  Ayah,
  DatabaseValidationReport,
  WallpaperItem,
  WallpaperStyleConfig,
} from './types/index.ts';

const PUBLIC_DIR = path.join(PROJECT_ROOT, 'public');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
};

export interface QuranAppInstance {
  db: QuranDatabase;
  handleRequest: (req: http.IncomingMessage, res: http.ServerResponse) => Promise<void>;
  close: () => Promise<void>;
}

export interface QuranServerInstance extends QuranAppInstance {
  server: http.Server;
  port: number;
}

export async function createQuranApp(options?: {
  dbPath?: string;
  enableBackgroundWatchers?: boolean;
}): Promise<QuranAppInstance> {
  const db = new QuranDatabase(options?.dbPath ?? DEFAULT_DB_PATH);
  let validationReport: DatabaseValidationReport = db.initializeAndValidate();
  const capabilities = await detectSystemCapabilities();

  // Ensure initial verse defaults to Surah Ash-Sharh 94:6
  const storedAyahId = db.getSetting('current_ayah_id');
  let currentAyah: Ayah | null = storedAyahId ? db.getAyahById(Number(storedAyahId)) : null;
  if (!currentAyah) {
    currentAyah = db.getAyahByReference(94, 6) ?? db.getAyahById(1);
    if (currentAyah) {
      db.recordRecentVerse(currentAyah.id);
      db.setSetting('current_ayah_id', String(currentAyah.id));
    }
  }

  let activeWallpaperId = db.getSetting('active_wallpaper_id') ?? 'wp_geometric_emerald_gold';
  const initialWps = db.getAllWallpapers();
  if (!initialWps.some((w) => w.id === activeWallpaperId) && initialWps[0]) {
    activeWallpaperId = initialWps[0].id;
    db.setSetting('active_wallpaper_id', activeWallpaperId);
  }

  let lastRenderedUrl: string | null = db.getSetting('last_rendered_url');
  const sseClients = new Set<http.ServerResponse>();
  const sessionWatcher = new WindowsSessionWatcher();
  let rotationTimer: NodeJS.Timeout | null = null;
  let reminderTimer: NodeJS.Timeout | null = null;
  let lastReminderDayKey = '';

  const broadcast = (event: string, payload: unknown) => {
    const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of sseClients) {
      try {
        res.write(data);
      } catch {
        sseClients.delete(res);
      }
    }
  };

  const getActiveWallpaper = (): WallpaperItem | null => {
    const all = db.getAllWallpapers();
    return all.find((w) => w.id === activeWallpaperId) ?? all[0] ?? null;
  };

  const rotateAndRender = async (applyToSystem: boolean) => {
    const settings = db.loadSettings();
    const style = db.loadStyleConfig();
    const nextAyah = selectNextVerse(
      db,
      settings.verseFilter,
      currentAyah?.id ?? null,
      settings.recentAvoidCount,
      true
    );
    if (!nextAyah) return null;
    currentAyah = nextAyah;

    if (
      settings.wallpaperChangeFrequency === 'screen_wake' ||
      settings.wallpaperChangeFrequency === 'daily'
    ) {
      const allWps = db.getAllWallpapers();
      const others = allWps.filter((w) => w.id !== activeWallpaperId);
      const pool = others.length > 0 ? others : allWps;
      if (pool.length > 0) {
        activeWallpaperId = pool[Math.floor(Math.random() * pool.length)].id;
        db.setSetting('active_wallpaper_id', activeWallpaperId);
      }
    }

    const wp = getActiveWallpaper();
    let windowsResult = null;
    if (wp) {
      const isDesktop = settings.wallpaperDestination === 'desktop' || settings.wallpaperDestination === 'both';
      const rendered = await renderQuranWallpaper({
        wallpaper: wp,
        ayah: nextAyah,
        style,
        width: isDesktop ? 1920 : 1080,
        height: isDesktop ? 1080 : 1920,
      });
      lastRenderedUrl = rendered.publicUrl;
      db.setSetting('last_rendered_url', rendered.publicUrl);
      if (applyToSystem) {
        windowsResult = await applyWindowsWallpaper(rendered.outputPath, settings.wallpaperDestination);
      }
    }

    broadcast('state-updated', {
      reason: 'verse-rotated',
      ayahId: nextAyah.id,
      lastRenderedUrl,
    });

    return { ayah: nextAyah, lastRenderedUrl, windowsResult };
  };

  const configureAutomation = () => {
    sessionWatcher.stop();
    if (rotationTimer) {
      clearInterval(rotationTimer);
      rotationTimer = null;
    }
    if (reminderTimer) {
      clearInterval(reminderTimer);
      reminderTimer = null;
    }

    if (options?.enableBackgroundWatchers === false) return;

    const settings = db.loadSettings();
    if (settings.autoUpdateEnabled) {
      if (settings.verseChangeFrequency === 'screen_wake') {
        sessionWatcher.start(() => {
          rotateAndRender(true).catch(() => undefined);
        });
      } else if (settings.verseChangeFrequency === 'every_30_min') {
        rotationTimer = setInterval(() => {
          rotateAndRender(true).catch(() => undefined);
        }, 30 * 60 * 1000);
      } else if (settings.verseChangeFrequency === 'every_hour') {
        rotationTimer = setInterval(() => {
          rotateAndRender(true).catch(() => undefined);
        }, 60 * 60 * 1000);
      } else if (settings.verseChangeFrequency === 'daily') {
        rotationTimer = setInterval(() => {
          rotateAndRender(true).catch(() => undefined);
        }, 24 * 60 * 60 * 1000);
      }
    }

    if (settings.notificationsEnabled) {
      reminderTimer = setInterval(() => {
        const now = new Date();
        const dayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
        if (
          now.getHours() === settings.reminderHour &&
          now.getMinutes() === settings.reminderMinute &&
          lastReminderDayKey !== dayKey
        ) {
          lastReminderDayKey = dayKey;
          const reminderAyah = selectNextVerse(
            db,
            settings.verseFilter,
            currentAyah?.id ?? null,
            settings.recentAvoidCount,
            false
          );
          if (reminderAyah) {
            broadcast('daily-reminder', {
              title: `Surah ${reminderAyah.surahNameEnglish ?? reminderAyah.surahId} ${reminderAyah.surahId}:${reminderAyah.ayahNumber}`,
              body: reminderAyah.englishTranslation,
            });
          }
        }
      }, 20000);
    }
  };

  configureAutomation();

  const buildFullState = () => {
    const settings = db.loadSettings();
    const styleConfig = db.loadStyleConfig();
    const wallpapers = db.getAllWallpapers();
    const activeWallpaper = wallpapers.find((w) => w.id === activeWallpaperId) ?? wallpapers[0] ?? null;
    const surahs = db.getAllSurahs();
    const favoriteAyahIds = db.getFavoriteAyahIds();
    const favoriteAyahs = db.getFavoriteAyahs();
    const storageStats = getWallpaperStorageStats();

    return {
      currentAyah,
      activeWallpaper,
      activeWallpaperId,
      wallpapers,
      wallpaperCategories: WALLPAPER_CATEGORIES,
      surahs,
      topics: TOPIC_CATEGORIES,
      topicAttribution: CURATED_TOPIC_ATTRIBUTION,
      presets: WALLPAPER_PRESETS,
      favoriteAyahIds,
      favoriteAyahs,
      settings,
      styleConfig,
      validationReport,
      capabilities: {
        ...capabilities,
        watcherActive: sessionWatcher.isRunning(),
      },
      storageStats,
      lastRenderedUrl,
    };
  };

  const handleRequest = async (req: http.IncomingMessage, res: http.ServerResponse) => {
    const reqUrl = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const pathname = decodeURIComponent(reqUrl.pathname);
    const method = (req.method ?? 'GET').toUpperCase();

    try {
      // SSE Stream
      if (method === 'GET' && pathname === '/api/events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        });
        res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return;
      }

      // API Routes
      if (method === 'GET' && pathname === '/api/state') {
        return sendJson(res, 200, buildFullState());
      }

      if (method === 'POST' && pathname === '/api/verse/next') {
        const body = await readJsonBody<{ applyToWindows?: boolean }>(req);
        const settings = db.loadSettings();
        const result = await rotateAndRender(Boolean(body.applyToWindows ?? settings.autoUpdateEnabled));
        return sendJson(res, 200, {
          currentAyah: result?.ayah ?? currentAyah,
          lastRenderedUrl: result?.lastRenderedUrl ?? lastRenderedUrl,
          windowsResult: result?.windowsResult ?? null,
        });
      }

      if (method === 'POST' && pathname === '/api/verse/select') {
        const body = await readJsonBody<{ surahId: number; ayahNumber: number }>(req);
        const ayah = selectManualVerse(db, Number(body.surahId), Number(body.ayahNumber));
        if (!ayah) return sendJson(res, 404, { error: 'Verse not found.' });
        currentAyah = ayah;
        const settings = db.loadSettings();
        const wp = getActiveWallpaper();
        if (wp && settings.autoUpdateEnabled) {
          const rendered = await renderQuranWallpaper({
            wallpaper: wp,
            ayah,
            style: db.loadStyleConfig(),
          });
          lastRenderedUrl = rendered.publicUrl;
          db.setSetting('last_rendered_url', rendered.publicUrl);
        }
        return sendJson(res, 200, { currentAyah, lastRenderedUrl });
      }

      if (method === 'POST' && pathname === '/api/favorites/ayah') {
        const body = await readJsonBody<{ ayahId: number }>(req);
        const id = Number(body.ayahId);
        const existing = new Set(db.getFavoriteAyahIds());
        if (existing.has(id)) {
          db.removeFavoriteAyah(id);
        } else {
          db.addFavoriteAyah(id);
        }
        return sendJson(res, 200, {
          favoriteAyahIds: db.getFavoriteAyahIds(),
          favoriteAyahs: db.getFavoriteAyahs(),
        });
      }

      const surahMatch = pathname.match(/^\/api\/surahs\/(\d+)$/);
      if (method === 'GET' && surahMatch) {
        const surahId = Number(surahMatch[1]);
        const surah = db.getSurahById(surahId);
        if (!surah) return sendJson(res, 404, { error: 'Surah not found.' });
        const ayahs = db.getAyahsBySurah(surahId);
        return sendJson(res, 200, { surah, ayahs });
      }

      if (method === 'GET' && pathname === '/api/search') {
        const q = reqUrl.searchParams.get('q') ?? '';
        const results = db.searchAyahs(q, 50);
        return sendJson(res, 200, { results });
      }

      if (method === 'GET' && pathname === '/api/wallpapers') {
        return sendJson(res, 200, { wallpapers: db.getAllWallpapers(), activeWallpaperId });
      }

      if (method === 'POST' && pathname === '/api/wallpapers/select') {
        const body = await readJsonBody<{ id: string }>(req);
        const wp = db.getWallpaperById(body.id);
        if (!wp) return sendJson(res, 404, { error: 'Wallpaper not found.' });
        activeWallpaperId = wp.id;
        db.setSetting('active_wallpaper_id', wp.id);
        return sendJson(res, 200, { activeWallpaperId, activeWallpaper: wp });
      }

      if (method === 'POST' && pathname === '/api/wallpapers/favorite') {
        const body = await readJsonBody<{ id: string }>(req);
        const wp = db.getWallpaperById(body.id);
        if (!wp) return sendJson(res, 404, { error: 'Wallpaper not found.' });
        db.setWallpaperFavorite(wp.id, !wp.isFavorite);
        return sendJson(res, 200, { wallpapers: db.getAllWallpapers() });
      }

      if (method === 'POST' && pathname === '/api/wallpapers/download') {
        const body = await readJsonBody<{ id: string }>(req);
        const wp = db.getWallpaperById(body.id);
        if (!wp) return sendJson(res, 404, { error: 'Wallpaper not found.' });
        copyBundledToDownloadedCache(wp);
        db.setWallpaperDownloaded(wp.id, true);
        return sendJson(res, 200, {
          wallpapers: db.getAllWallpapers(),
          storageStats: getWallpaperStorageStats(),
          downloadUrl: wp.publicUrl,
        });
      }

      if (method === 'POST' && pathname === '/api/wallpapers/import') {
        const body = await readJsonBody<{
          dataUrl: string;
          fileName: string;
          wallpaperName: string;
          isFavorite?: boolean;
          setActive?: boolean;
          crop?: { left: number; top: number; width: number; height: number } | null;
        }>(req, 25 * 1024 * 1024);

        const match = body.dataUrl?.match(/^data:image\/[a-zA-Z0-9+.-]+;base64,(.+)$/);
        if (!match) {
          return sendJson(res, 400, { error: 'Invalid base64 image payload.' });
        }
        const buffer = Buffer.from(match[1], 'base64');
        const item = await importUploadedWallpaper({
          buffer,
          originalName: body.fileName || 'upload.jpg',
          wallpaperName: body.wallpaperName || 'Imported Wallpaper',
          isFavorite: Boolean(body.isFavorite),
          crop: body.crop ?? null,
        });
        db.upsertWallpaper(item);
        if (body.setActive !== false) {
          activeWallpaperId = item.id;
          db.setSetting('active_wallpaper_id', item.id);
        }
        return sendJson(res, 200, {
          imported: item,
          wallpapers: db.getAllWallpapers(),
          activeWallpaperId,
          storageStats: getWallpaperStorageStats(),
        });
      }

      const wpDeleteMatch = pathname.match(/^\/api\/wallpapers\/([^/]+)$/);
      if (method === 'DELETE' && wpDeleteMatch) {
        const id = wpDeleteMatch[1];
        const wp = db.getWallpaperById(id);
        if (!wp) return sendJson(res, 404, { error: 'Wallpaper not found.' });
        if (!wp.isImported) {
          return sendJson(res, 400, { error: 'Only imported wallpapers can be deleted.' });
        }
        if (fs.existsSync(wp.imagePath)) {
          fs.unlinkSync(wp.imagePath);
        }
        db.deleteWallpaper(id);
        const remaining = db.getAllWallpapers();
        if (activeWallpaperId === id && remaining[0]) {
          activeWallpaperId = remaining[0].id;
          db.setSetting('active_wallpaper_id', activeWallpaperId);
        }
        return sendJson(res, 200, {
          wallpapers: remaining,
          activeWallpaperId,
          storageStats: getWallpaperStorageStats(),
        });
      }

      if (method === 'POST' && pathname === '/api/style') {
        const body = await readJsonBody<Partial<WallpaperStyleConfig> & { reset?: boolean }>(req);
        const nextStyle: WallpaperStyleConfig = body.reset
          ? DEFAULT_WALLPAPER_STYLE
          : { ...db.loadStyleConfig(), ...body };
        db.saveStyleConfig(nextStyle);
        return sendJson(res, 200, { styleConfig: nextStyle });
      }

      if (method === 'POST' && pathname === '/api/wallpaper/render') {
        const body = await readJsonBody<{
          applyToWindows?: boolean;
          width?: number;
          height?: number;
        }>(req);
        const wp = getActiveWallpaper();
        if (!wp || !currentAyah) {
          return sendJson(res, 400, { error: 'No active wallpaper or verse selected.' });
        }
        const settings = db.loadSettings();
        const style = db.loadStyleConfig();
        const isDesktop = settings.wallpaperDestination === 'desktop' || settings.wallpaperDestination === 'both';
        const rendered = await renderQuranWallpaper({
          wallpaper: wp,
          ayah: currentAyah,
          style,
          width: body.width ?? (isDesktop ? 1920 : 1080),
          height: body.height ?? (isDesktop ? 1080 : 1920),
        });
        lastRenderedUrl = rendered.publicUrl;
        db.setSetting('last_rendered_url', rendered.publicUrl);

        let windowsResult = null;
        if (body.applyToWindows) {
          windowsResult = await applyWindowsWallpaper(rendered.outputPath, settings.wallpaperDestination);
        }
        return sendJson(res, 200, {
          renderedUrl: rendered.publicUrl,
          outputPath: rendered.outputPath,
          width: rendered.width,
          height: rendered.height,
          windowsResult,
        });
      }

      if (method === 'GET' && pathname === '/api/wallpaper/download-rendered') {
        const wp = getActiveWallpaper();
        if (!wp || !currentAyah) {
          return sendJson(res, 400, { error: 'No active wallpaper or verse.' });
        }
        const rendered = await renderQuranWallpaper({
          wallpaper: wp,
          ayah: currentAyah,
          style: db.loadStyleConfig(),
          width: 1080,
          height: 1920,
        });
        const buf = fs.readFileSync(rendered.outputPath);
        res.writeHead(200, {
          'Content-Type': 'image/jpeg',
          'Content-Disposition': `attachment; filename="quranic_moments_${currentAyah.surahId}_${currentAyah.ayahNumber}.jpg"`,
          'Content-Length': buf.length,
        });
        res.end(buf);
        return;
      }

      if (method === 'POST' && pathname === '/api/settings') {
        const body = await readJsonBody<Partial<AppSettings>>(req);
        const next: AppSettings = { ...db.loadSettings(), ...body };
        db.saveSettings(next);
        configureAutomation();
        return sendJson(res, 200, {
          settings: next,
          watcherActive: sessionWatcher.isRunning(),
        });
      }

      if (method === 'POST' && pathname === '/api/database/revalidate') {
        const body = await readJsonBody<{ rebuild?: boolean }>(req);
        validationReport = body.rebuild ? db.rebuildAndValidate() : db.validate();
        return sendJson(res, 200, { validationReport });
      }

      if (method === 'POST' && pathname === '/api/storage/clear-cache') {
        clearRenderedAndDownloadedCache();
        return sendJson(res, 200, { storageStats: getWallpaperStorageStats() });
      }

      // Static Assets
      if (method === 'GET' && pathname.startsWith('/assets/fonts/')) {
        return serveStaticFile(res, FONTS_DIR, pathname.replace('/assets/fonts/', ''));
      }
      if (method === 'GET' && pathname.startsWith('/assets/wallpapers/')) {
        return serveStaticFile(res, BUNDLED_WALLPAPERS_DIR, pathname.replace('/assets/wallpapers/', ''));
      }
      if (method === 'GET' && pathname.startsWith('/data/')) {
        return serveStaticFile(res, DATA_DIR, pathname.replace('/data/', ''));
      }

      if (method === 'GET') {
        const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
        return serveStaticFile(res, PUBLIC_DIR, relPath);
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      sendJson(res, 500, {
        error: err instanceof Error ? err.message : 'Internal server error',
      });
    }
  };

  const close = async () => {
    sessionWatcher.stop();
    if (rotationTimer) clearInterval(rotationTimer);
    if (reminderTimer) clearInterval(reminderTimer);
    for (const c of sseClients) c.end();
    sseClients.clear();
    db.close();
  };

  return { db, handleRequest, close };
}

export async function createQuranServer(options?: {
  dbPath?: string;
  port?: number;
  enableBackgroundWatchers?: boolean;
}): Promise<QuranServerInstance> {
  const app = await createQuranApp(options);
  const server = http.createServer((req, res) => {
    void app.handleRequest(req, res);
  });

  const targetPort = options?.port ?? Number(process.env.PORT || 3456);
  await new Promise<void>((resolve) => {
    server.listen(targetPort, '127.0.0.1', () => resolve());
  });
  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : targetPort;

  return {
    ...app,
    server,
    port: actualPort,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await app.close();
    },
  };
}

function sendJson(res: http.ServerResponse, status: number, data: unknown): void {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

async function readJsonBody<T>(req: http.IncomingMessage, maxBytes = 2 * 1024 * 1024): Promise<T> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      throw new Error('Request payload too large.');
    }
    chunks.push(buf);
  }
  const text = Buffer.concat(chunks).toString('utf8').trim();
  if (!text) return {} as T;
  return JSON.parse(text) as T;
}

function serveStaticFile(res: http.ServerResponse, baseDir: string, relativePath: string): void {
  const safePath = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.join(baseDir, safePath);
  if (!fullPath.startsWith(baseDir) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
    return;
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
}

// Start server when executed directly via `node src/server.ts`
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  createQuranServer().then(({ port }) => {
    console.log(`Quranic Moments (Node.js) running at http://127.0.0.1:${port}`);
  });
}
