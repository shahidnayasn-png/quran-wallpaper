import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { BUNDLED_WALLPAPERS, BUNDLED_WALLPAPER_ASSET_MAP } from '../constants/wallpapers';
import {
  deleteWallpaperRecord,
  updateWallpaperDownloadPath,
  upsertWallpaper,
} from '../database/quranDb';
import { WallpaperItem } from '../types';

const WALLPAPER_DIR_NAME = 'wallpapers';
const SUPPORTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

export function getWallpapersDirectory(): Directory {
  const dir = new Directory(Paths.document, WALLPAPER_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

export function isSupportedWallpaperUri(uri: string, mimeType?: string | null): boolean {
  const lowerUri = uri.toLowerCase();
  const hasExt = SUPPORTED_EXTENSIONS.some((ext) => lowerUri.includes(ext));
  if (hasExt) return true;
  if (mimeType) {
    return ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(mimeType.toLowerCase());
  }
  return false;
}

export async function ensureWallpaperLocalFile(item: WallpaperItem): Promise<string> {
  if (item.imagePath && !item.imagePath.startsWith('bundled://')) {
    try {
      const existing = new File(item.imagePath);
      if (existing.exists && (existing.size ?? 0) > 0) {
        return existing.uri;
      }
    } catch {
      // Fall through to re-materialize bundled asset
    }
  }

  const key = item.bundledKey ?? item.id;
  const spec = BUNDLED_WALLPAPERS.find((w) => w.id === key);
  if (!spec) {
    throw new Error(`Wallpaper file missing and cannot be recovered: ${item.wallpaperName}`);
  }

  const dir = getWallpapersDirectory();
  const destFile = new File(dir, spec.filename);

  if (destFile.exists && (destFile.size ?? 0) > 0) {
    await updateWallpaperDownloadPath(item.id, destFile.uri, true);
    return destFile.uri;
  }

  const asset = Asset.fromModule(spec.assetModule);
  await asset.downloadAsync();
  const sourceUri = asset.localUri ?? asset.uri;
  if (!sourceUri) {
    throw new Error(`Unable to resolve bundled asset for ${item.wallpaperName}`);
  }

  const sourceFile = new File(sourceUri);
  if (destFile.exists) {
    destFile.delete();
  }
  sourceFile.copy(destFile);

  await updateWallpaperDownloadPath(item.id, destFile.uri, true);
  return destFile.uri;
}

export function resolveWallpaperImageSource(item: WallpaperItem | null): { uri: string } | number | null {
  if (!item) return null;
  if (item.imagePath && !item.imagePath.startsWith('bundled://')) {
    return { uri: item.imagePath };
  }
  const key = item.bundledKey ?? item.id;
  const assetModule = BUNDLED_WALLPAPER_ASSET_MAP[key];
  return assetModule ?? null;
}

export async function pickLocalWallpaperImage(): Promise<{
  uri: string;
  width: number;
  height: number;
  fileName: string;
} | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 1,
    exif: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  if (!isSupportedWallpaperUri(asset.uri, asset.mimeType)) {
    throw new Error('Unsupported image format. Please select a JPG, JPEG, PNG, or WebP image.');
  }

  return {
    uri: asset.uri,
    width: asset.width ?? 1080,
    height: asset.height ?? 1920,
    fileName: asset.fileName ?? `imported_${Date.now()}.jpg`,
  };
}

export interface CropRegion {
  originX: number;
  originY: number;
  width: number;
  height: number;
}

export async function saveCroppedImportedWallpaper(params: {
  sourceUri: string;
  cropRegion: CropRegion;
  name: string;
  favorite?: boolean;
}): Promise<WallpaperItem> {
  const { sourceUri, cropRegion, name, favorite = false } = params;
  const safeCrop: CropRegion = {
    originX: Math.max(0, Math.round(cropRegion.originX)),
    originY: Math.max(0, Math.round(cropRegion.originY)),
    width: Math.max(100, Math.round(cropRegion.width)),
    height: Math.max(100, Math.round(cropRegion.height)),
  };

  const manipulated = await ImageManipulator.manipulateAsync(
    sourceUri,
    [{ crop: safeCrop }, { resize: { width: 1080 } }],
    { compress: 0.92, format: ImageManipulator.SaveFormat.JPEG }
  );

  const dir = getWallpapersDirectory();
  const id = `wp_imported_${Date.now()}`;
  const destFile = new File(dir, `${id}.jpg`);
  const tempFile = new File(manipulated.uri);
  if (destFile.exists) {
    destFile.delete();
  }
  tempFile.copy(destFile);

  const item: WallpaperItem = {
    id,
    imagePath: destFile.uri,
    wallpaperName: name.trim() || 'My Imported Wallpaper',
    wallpaperCategory: 'Imported',
    isFavorite: favorite,
    isImported: true,
    isDownloaded: true,
    createdAt: new Date().toISOString(),
  };

  await upsertWallpaper(item);
  return item;
}

export async function deleteImportedWallpaper(item: WallpaperItem): Promise<void> {
  if (!item.isImported) {
    throw new Error('Only imported wallpapers can be deleted.');
  }
  if (item.imagePath && !item.imagePath.startsWith('bundled://')) {
    try {
      const f = new File(item.imagePath);
      if (f.exists) {
        f.delete();
      }
    } catch {
      // Ignore missing file on disk
    }
  }
  await deleteWallpaperRecord(item.id);
}

export async function removeDownloadedCacheForBundled(item: WallpaperItem): Promise<void> {
  if (item.isImported) return;
  if (item.imagePath && !item.imagePath.startsWith('bundled://')) {
    try {
      const f = new File(item.imagePath);
      if (f.exists) {
        f.delete();
      }
    } catch {
      // ignore
    }
  }
  const key = item.bundledKey ?? item.id;
  await updateWallpaperDownloadPath(item.id, `bundled://${key}`, false);
}

export async function getWallpaperStorageStats(): Promise<{
  fileCount: number;
  totalBytes: number;
}> {
  const dir = getWallpapersDirectory();
  if (!dir.exists) return { fileCount: 0, totalBytes: 0 };
  const entries = dir.list();
  let fileCount = 0;
  let totalBytes = 0;
  for (const entry of entries) {
    if (entry instanceof File) {
      fileCount++;
      totalBytes += entry.size ?? 0;
    }
  }
  return { fileCount, totalBytes };
}
