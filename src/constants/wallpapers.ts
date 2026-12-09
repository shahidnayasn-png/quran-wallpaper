import type { WallpaperCategory } from '../types/index.ts';

export const WALLPAPER_CATEGORIES: WallpaperCategory[] = [
  'Nature',
  'Mountains',
  'Ocean',
  'Sky',
  'Sunset',
  'Night sky',
  'Mosques',
  'Islamic architecture',
  'Islamic geometric patterns',
  'Minimalist backgrounds',
  'Dark backgrounds',
  'Abstract backgrounds',
];

export interface BundledWallpaperSpec {
  id: string;
  name: string;
  category: WallpaperCategory;
  filename: string;
}

export const BUNDLED_WALLPAPERS: BundledWallpaperSpec[] = [
  { id: 'wp_nature_emerald_forest', name: 'Emerald Forest Canopy', category: 'Nature', filename: 'nature_emerald_forest.jpg' },
  { id: 'wp_nature_misty_olive', name: 'Misty Olive Grove', category: 'Nature', filename: 'nature_misty_olive.jpg' },
  { id: 'wp_mountains_alpine_dawn', name: 'Alpine Dawn Peaks', category: 'Mountains', filename: 'mountains_alpine_dawn.jpg' },
  { id: 'wp_mountains_emerald_ridge', name: 'Emerald Ridge', category: 'Mountains', filename: 'mountains_emerald_ridge.jpg' },
  { id: 'wp_ocean_turquoise_horizon', name: 'Turquoise Horizon', category: 'Ocean', filename: 'ocean_turquoise_horizon.jpg' },
  { id: 'wp_ocean_moonlit_tide', name: 'Moonlit Tide', category: 'Ocean', filename: 'ocean_moonlit_tide.jpg' },
  { id: 'wp_sky_serene_clouds', name: 'Serene Morning Clouds', category: 'Sky', filename: 'sky_serene_clouds.jpg' },
  { id: 'wp_sky_golden_azure', name: 'Golden Azure Expanse', category: 'Sky', filename: 'sky_golden_azure.jpg' },
  { id: 'wp_sunset_amber_dusk', name: 'Amber Desert Dusk', category: 'Sunset', filename: 'sunset_amber_dusk.jpg' },
  { id: 'wp_sunset_crimson_glow', name: 'Crimson Horizon Glow', category: 'Sunset', filename: 'sunset_crimson_glow.jpg' },
  { id: 'wp_nightsky_starlit_crescent', name: 'Starlit Crescent Night', category: 'Night sky', filename: 'nightsky_starlit_crescent.jpg' },
  { id: 'wp_nightsky_milky_oasis', name: 'Milky Way Oasis', category: 'Night sky', filename: 'nightsky_milky_oasis.jpg' },
  { id: 'wp_mosques_grand_dome', name: 'Grand Dome Silhouette', category: 'Mosques', filename: 'mosques_grand_dome.jpg' },
  { id: 'wp_mosques_dawn_minaret', name: 'Dawn Minaret Courtyard', category: 'Mosques', filename: 'mosques_dawn_minaret.jpg' },
  { id: 'wp_arch_andalusian_horseshoe', name: 'Andalusian Horseshoe Arch', category: 'Islamic architecture', filename: 'arch_andalusian_horseshoe.jpg' },
  { id: 'wp_arch_muqarnas_light', name: 'Muqarnas Vault Light', category: 'Islamic architecture', filename: 'arch_muqarnas_light.jpg' },
  { id: 'wp_geometric_emerald_gold', name: 'Emerald & Gold 8-Fold Star', category: 'Islamic geometric patterns', filename: 'geometric_emerald_gold.jpg' },
  { id: 'wp_geometric_cream_bronze', name: 'Bronze Girih Lattice', category: 'Islamic geometric patterns', filename: 'geometric_cream_bronze.jpg' },
  { id: 'wp_minimal_warm_parchment', name: 'Warm Parchment Linen', category: 'Minimalist backgrounds', filename: 'minimal_warm_parchment.jpg' },
  { id: 'wp_minimal_soft_sage', name: 'Soft Sage Frame', category: 'Minimalist backgrounds', filename: 'minimal_soft_sage.jpg' },
  { id: 'wp_dark_obsidian_gold', name: 'Obsidian Gold Thread', category: 'Dark backgrounds', filename: 'dark_obsidian_gold.jpg' },
  { id: 'wp_dark_midnight_slate', name: 'Midnight Velvet Slate', category: 'Dark backgrounds', filename: 'dark_midnight_slate.jpg' },
  { id: 'wp_abstract_emerald_silk', name: 'Emerald Silk Flow', category: 'Abstract backgrounds', filename: 'abstract_emerald_silk.jpg' },
  { id: 'wp_abstract_golden_waves', name: 'Luminous Golden Waves', category: 'Abstract backgrounds', filename: 'abstract_golden_waves.jpg' },
];
