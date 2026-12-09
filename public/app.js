const COLOR_SWATCHES = [
  '#FFFFFF',
  '#F6F1E6',
  '#E8C97F',
  '#A7E3C6',
  '#E4D4B4',
  '#16201C',
  '#0A3526',
];

let state = null;
let currentView = 'home';
let selectedWpCategory = 'All';
let quranSearchMode = 'surahs';
let currentSurahDetail = null;
let favTab = 'verses';
let previewContext = { wallpaperId: null, showOverlay: true };

// Import modal state
let importState = {
  dataUrl: '',
  fileName: '',
  naturalW: 1080,
  naturalH: 1920,
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  dragging: false,
  startX: 0,
  startY: 0,
};

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function showToast(msg) {
  const el = document.getElementById('toast-banner');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 3600);
}

function applyTheme() {
  const mode = state?.settings?.themeMode || 'light';
  let resolved = mode;
  if (mode === 'system') {
    resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.body.setAttribute('data-theme', resolved);
}

function getEnglishFontCss(id) {
  if (id === 'playfair') return "'Playfair Display', serif";
  if (id === 'inter') return "'Inter', sans-serif";
  return "'Lora', serif";
}

function renderLockMockup(container, wallpaper, ayah, style, compact = false, showOverlay = true) {
  const scale = compact ? 0.56 : 0.78;
  const enPx = Math.round((style.englishFontSize || 18) * scale);
  const refPx = Math.max(9, Math.round(enPx * 0.84));
  const bgUrl = wallpaper ? wallpaper.publicUrl : '';
  const justify =
    style.textPosition === 'top'
      ? 'flex-start'
      : style.textPosition === 'bottom'
      ? 'flex-end'
      : 'center';

  const boxBg =
    style.textBackgroundOpacity > 0.01
      ? `rgba(7, 17, 13, ${Number(style.textBackgroundOpacity).toFixed(2)})`
      : 'transparent';
  const boxBorder =
    style.textBackgroundOpacity > 0.01
      ? `1px solid rgba(215, 176, 92, ${(style.textBackgroundOpacity * 0.45).toFixed(2)})`
      : 'none';
  const shadow = style.shadowEnabled ? '0 2px 6px rgba(0,0,0,0.75)' : 'none';
  const translateY = ((style.verticalOffsetPercent || 0) / 100) * (compact ? 180 : 280);

  container.className = `lock-mockup${compact ? ' compact' : ''}`;
  container.style.backgroundImage = bgUrl ? `url('${bgUrl}')` : '';

  if (!showOverlay) {
    container.innerHTML = '';
    return;
  }

  const refLine = ayah
    ? `Surah ${ayah.surahNameEnglish || ayah.surahId} ${ayah.surahId}:${ayah.ayahNumber}`
    : 'Surah Ash-Sharh 94:6';

  container.innerHTML = `
    <div class="lock-clock">
      <div class="time">05:14</div>
      <div class="date">Al-Jumu'ah • Quranic Moments</div>
    </div>
    <div class="lock-verse-zone" style="justify-content:${justify};">
      <div class="lock-verse-box" style="background:${boxBg};border:${boxBorder};transform:translateY(${translateY}px);text-align:${style.textAlignment};">
        <p class="lock-en" style="font-family:${getEnglishFontCss(style.englishFont)};font-size:${enPx}px;line-height:${style.lineSpacing};color:${style.textColor};text-shadow:${shadow};">${escapeHtml(ayah?.englishTranslation || '')}</p>
        ${style.showReference ? `<p class="lock-ref" style="font-family:${getEnglishFontCss(style.englishFont)};font-size:${refPx}px;text-shadow:${shadow};">${escapeHtml(refLine)}</p>` : ''}
      </div>
    </div>
  `;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderTopbar() {
  const pill = document.getElementById('btn-toggle-auto');
  const label = document.getElementById('auto-status-label');
  const enabled = Boolean(state.settings.autoUpdateEnabled);
  pill.classList.toggle('active', enabled);
  label.textContent = enabled ? 'Auto-Lock On' : 'Auto-Lock Off';
}

function renderHome() {
  const ayah = state.currentAyah;
  const style = state.styleConfig;
  const wp = state.activeWallpaper;
  const isFav = ayah && state.favoriteAyahIds.includes(ayah.id);

  const enEl = document.getElementById('home-english');
  enEl.textContent = ayah?.englishTranslation || '';
  enEl.style.fontFamily = getEnglishFontCss(style.englishFont);

  document.getElementById('home-reference').textContent = ayah
    ? `Surah ${ayah.surahNameEnglish || ayah.surahId} ${ayah.surahId}:${ayah.ayahNumber}`
    : '';
  document.getElementById('home-juz').textContent = ayah ? `Juz ${ayah.juzNumber}` : '';
  document.getElementById('btn-home-fav').textContent = isFav ? '♥ Favorited' : '♡ Favorite';

  const f = state.settings.verseFilter;
  let filterText = 'All 6,236 Ayahs';
  if (f.type === 'favorites') filterText = 'Saved Favorites';
  else if (f.type === 'topic') {
    const t = state.topics.find((x) => x.id === f.topicId);
    if (t) filterText = t.name;
  } else if (f.type === 'surah') {
    const s = state.surahs.find((x) => x.id === f.surahId);
    if (s) filterText = `Surah ${s.nameEnglish}`;
  }
  document.getElementById('filter-label').textContent = filterText;

  document.getElementById('active-wp-subtitle').textContent = `${
    wp?.wallpaperName || 'Wallpaper'
  } • ${state.settings.verseChangeFrequency.replace(/_/g, ' ')}`;

  renderLockMockup(document.getElementById('home-lock-preview'), wp, ayah, style, true, true);
}

function renderWallpapers() {
  const pills = document.getElementById('wp-category-pills');
  const cats = ['All', 'Imported', ...state.wallpaperCategories];
  pills.innerHTML = cats
    .map(
      (c) =>
        `<button class="pill-btn ${selectedWpCategory === c ? 'active' : ''}" data-cat="${escapeHtml(
          c
        )}" type="button">${escapeHtml(c)}</button>`
    )
    .join('');

  pills.querySelectorAll('.pill-btn').forEach((btn) => {
    btn.onclick = () => {
      selectedWpCategory = btn.getAttribute('data-cat');
      renderWallpapers();
    };
  });

  const filtered = state.wallpapers.filter((w) => {
    if (selectedWpCategory === 'All') return true;
    if (selectedWpCategory === 'Imported') return w.isImported;
    return w.wallpaperCategory === selectedWpCategory;
  });

  const grid = document.getElementById('wp-grid');
  if (filtered.length === 0) {
    grid.innerHTML = `<div class="card"><p class="muted">No wallpapers in ${escapeHtml(selectedWpCategory)}. Import a JPG, PNG, or WebP photo above.</p></div>`;
    return;
  }

  grid.innerHTML = filtered
    .map((w) => {
      const active = w.id === state.activeWallpaperId;
      return `
        <div class="wp-tile ${active ? 'active' : ''}" data-wp-id="${escapeHtml(w.id)}">
          <img src="${escapeHtml(w.publicUrl)}" alt="${escapeHtml(w.wallpaperName)}" loading="lazy" />
          <div class="wp-tile-top">
            ${active ? '<span class="wp-active-badge">Active</span>' : '<span></span>'}
            <button class="wp-heart-btn ${w.isFavorite ? 'saved' : ''}" data-fav-wp="${escapeHtml(w.id)}" type="button">
              ${w.isFavorite ? '♥' : '♡'}
            </button>
          </div>
          <div class="wp-tile-meta">
            <strong>${escapeHtml(w.wallpaperName)}</strong>
            <span>${escapeHtml(w.wallpaperCategory)}</span>
          </div>
        </div>
      `;
    })
    .join('');

  grid.querySelectorAll('.wp-tile').forEach((tile) => {
    tile.onclick = (e) => {
      const favBtn = e.target.closest('[data-fav-wp]');
      if (favBtn) {
        e.stopPropagation();
        toggleFavoriteWallpaper(favBtn.getAttribute('data-fav-wp'));
        return;
      }
      openWallpaperPreviewModal(tile.getAttribute('data-wp-id'));
    };
  });
}

function renderAyahCards(container, ayahs) {
  if (!ayahs.length) {
    container.innerHTML = '<div class="card"><p class="muted">No matching verses found.</p></div>';
    return;
  }
  container.innerHTML = ayahs
    .map((a) => {
      const isFav = state.favoriteAyahIds.includes(a.id);
      const isCurrent = state.currentAyah?.id === a.id;
      const ref = `Surah ${a.surahNameEnglish || a.surahId} ${a.surahId}:${a.ayahNumber}`;
      return `
        <div class="ayah-card">
          <div class="ayah-card-top">
            <span class="chip-primary">${escapeHtml(ref)}</span>
            <span class="juz-pill">Juz ${a.juzNumber}</span>
          </div>
          <p class="ayah-en">${escapeHtml(a.englishTranslation)}</p>
          <div class="ayah-actions">
            <button class="btn-outline" data-ayah-fav="${a.id}" type="button">${isFav ? '♥ Saved' : '♡ Favorite'}</button>
            <button class="btn-outline" data-ayah-copy="${a.surahId}:${a.ayahNumber}" type="button">↗ Copy</button>
            <button class="${isCurrent ? 'btn-primary' : 'btn-outline'}" data-ayah-set="${a.surahId}:${a.ayahNumber}" type="button">
              ${isCurrent ? '✓ Active Verse' : 'Set Lock Screen'}
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('[data-ayah-fav]').forEach((btn) => {
    btn.onclick = () => toggleFavoriteAyah(Number(btn.getAttribute('data-ayah-fav')));
  });
  container.querySelectorAll('[data-ayah-copy]').forEach((btn) => {
    btn.onclick = () => {
      const [s, a] = btn.getAttribute('data-ayah-copy').split(':').map(Number);
      const found = ayahs.find((x) => x.surahId === s && x.ayahNumber === a);
      if (found) copyVerse(found);
    };
  });
  container.querySelectorAll('[data-ayah-set]').forEach((btn) => {
    btn.onclick = () => {
      const [s, a] = btn.getAttribute('data-ayah-set').split(':').map(Number);
      selectManualVerse(s, a);
    };
  });
}

async function renderQuranLibrary() {
  const q = document.getElementById('quran-search-input').value.trim().toLowerCase();
  const surahListEl = document.getElementById('quran-surah-list');
  const ayahResultsEl = document.getElementById('quran-ayah-results');
  const detailEl = document.getElementById('surah-detail-view');

  if (currentSurahDetail) {
    surahListEl.classList.add('hidden');
    ayahResultsEl.classList.add('hidden');
    detailEl.classList.remove('hidden');
    document.getElementById('surah-detail-title').textContent = `${currentSurahDetail.surah.id}. ${currentSurahDetail.surah.nameEnglish}`;
    renderAyahCards(document.getElementById('surah-detail-ayahs'), currentSurahDetail.ayahs);
    return;
  }

  detailEl.classList.add('hidden');

  if (quranSearchMode === 'surahs') {
    surahListEl.classList.remove('hidden');
    ayahResultsEl.classList.add('hidden');
    const filtered = state.surahs.filter(
      (s) =>
        !q ||
        s.nameEnglish.toLowerCase().includes(q) ||
        s.englishTranslation.toLowerCase().includes(q) ||
        s.nameArabic.includes(q) ||
        String(s.id) === q
    );
    surahListEl.innerHTML = filtered
      .map(
        (s) => `
      <button class="surah-item" data-surah-id="${s.id}" type="button">
        <div class="surah-num">${s.id}</div>
        <div>
          <strong>${escapeHtml(s.nameEnglish)}</strong>
          <div class="muted small">${escapeHtml(s.englishTranslation)} • ${escapeHtml(s.revelationType)} • ${s.totalAyahs} Ayahs</div>
        </div>
      </button>
    `
      )
      .join('');
    surahListEl.querySelectorAll('.surah-item').forEach((btn) => {
      btn.onclick = async () => {
        const id = Number(btn.getAttribute('data-surah-id'));
        currentSurahDetail = await api(`/api/surahs/${id}`);
        renderQuranLibrary();
      };
    });
  } else {
    surahListEl.classList.add('hidden');
    ayahResultsEl.classList.remove('hidden');
    if (q.length < 2) {
      ayahResultsEl.innerHTML = '<div class="card"><p class="muted">Type at least 2 characters to search across all 6,236 Ayahs offline.</p></div>';
    } else {
      const data = await api(`/api/search?q=${encodeURIComponent(q)}`);
      renderAyahCards(ayahResultsEl, data.results);
    }
  }
}

function renderFavorites() {
  const versesEl = document.getElementById('fav-verses-list');
  const wpsEl = document.getElementById('fav-wps-grid');
  const searchWrap = document.getElementById('fav-search-wrap');

  if (favTab === 'verses') {
    versesEl.classList.remove('hidden');
    searchWrap.classList.remove('hidden');
    wpsEl.classList.add('hidden');
    const q = document.getElementById('fav-search-input').value.trim().toLowerCase();
    const list = state.favoriteAyahs.filter(
      (a) =>
        !q ||
        a.englishTranslation.toLowerCase().includes(q) ||
        (a.surahNameEnglish || '').toLowerCase().includes(q)
    );
    renderAyahCards(versesEl, list);
  } else {
    versesEl.classList.add('hidden');
    searchWrap.classList.add('hidden');
    wpsEl.classList.remove('hidden');
    const favWps = state.wallpapers.filter((w) => w.isFavorite);
    if (!favWps.length) {
      wpsEl.innerHTML = '<div class="card"><p class="muted">No favorite wallpapers yet.</p></div>';
      return;
    }
    wpsEl.innerHTML = favWps
      .map(
        (w) => `
      <div class="wp-tile ${w.id === state.activeWallpaperId ? 'active' : ''}" data-wp-id="${escapeHtml(w.id)}">
        <img src="${escapeHtml(w.publicUrl)}" alt="${escapeHtml(w.wallpaperName)}" />
        <div class="wp-tile-meta">
          <strong>${escapeHtml(w.wallpaperName)}</strong>
          <span>${escapeHtml(w.wallpaperCategory)}</span>
        </div>
      </div>
    `
      )
      .join('');
    wpsEl.querySelectorAll('.wp-tile').forEach((tile) => {
      tile.onclick = () => openWallpaperPreviewModal(tile.getAttribute('data-wp-id'));
    });
  }
}

function renderChoicePills(containerId, options, currentVal, onSelect) {
  const el = document.getElementById(containerId);
  el.innerHTML = options
    .map(
      (o) =>
        `<button class="choice-pill ${o.value === currentVal ? 'active' : ''}" data-val="${escapeHtml(
          o.value
        )}" type="button">${escapeHtml(o.label)}</button>`
    )
    .join('');
  el.querySelectorAll('.choice-pill').forEach((btn) => {
    btn.onclick = () => onSelect(btn.getAttribute('data-val'));
  });
}

function renderSettings() {
  const s = state.settings;
  const st = state.styleConfig;
  document.getElementById('set-auto-enabled').checked = s.autoUpdateEnabled;
  document.getElementById('set-notif-enabled').checked = s.notificationsEnabled;
  document.getElementById('set-notif-time').value = `${String(s.reminderHour).padStart(2, '0')}:${String(
    s.reminderMinute
  ).padStart(2, '0')}`;

  renderChoicePills(
    'set-verse-freq',
    [
      { value: 'screen_wake', label: 'Every Screen Wake' },
      { value: 'every_30_min', label: 'Every 30 Min' },
      { value: 'every_hour', label: 'Every Hour' },
      { value: 'daily', label: 'Once Per Day' },
      { value: 'manual', label: 'Manual' },
    ],
    s.verseChangeFrequency,
    (val) => updateSettings({ verseChangeFrequency: val })
  );

  renderChoicePills(
    'set-wp-freq',
    [
      { value: 'fixed', label: 'Keep Fixed' },
      { value: 'daily', label: 'Change Daily' },
      { value: 'screen_wake', label: 'Every Wake' },
    ],
    s.wallpaperChangeFrequency,
    (val) => updateSettings({ wallpaperChangeFrequency: val })
  );

  renderChoicePills(
    'set-destination',
    [
      { value: 'lock', label: 'Windows Lock Screen' },
      { value: 'desktop', label: 'Desktop' },
      { value: 'both', label: 'Both' },
    ],
    s.wallpaperDestination,
    (val) => updateSettings({ wallpaperDestination: val })
  );

  renderChoicePills(
    'set-theme',
    [
      { value: 'light', label: 'Cream Light' },
      { value: 'dark', label: 'Obsidian Dark' },
      { value: 'system', label: 'System' },
    ],
    s.themeMode,
    (val) => updateSettings({ themeMode: val })
  );

  renderChoicePills(
    'set-english-font',
    [
      { value: 'playfair', label: 'Playfair Display' },
      { value: 'lora', label: 'Lora' },
      { value: 'inter', label: 'Inter' },
    ],
    st.englishFont,
    (val) => updateStyle({ englishFont: val })
  );

  const cap = state.capabilities;
  document.getElementById('capabilities-note').textContent = `Runtime: Node ${cap.nodeVersion} • ${
    cap.sqliteEngine
  } • Screen-Wake Watcher: ${cap.watcherActive ? 'Active' : 'Standby'}. ${cap.limitationNote || ''}`;

  const vr = state.validationReport;
  const stg = state.storageStats;
  document.getElementById('db-status-box').innerHTML = `
    <strong>Integrity:</strong> ${vr.isValid ? 'Verified Offline ✓' : 'Issues Detected'}<br/>
    <strong>Surahs:</strong> ${vr.surahCount}/${vr.expectedSurahCount} &bull;
    <strong>Ayahs:</strong> ${vr.ayahCount}/${vr.expectedAyahCount} &bull;
    <strong>Duplicates:</strong> ${vr.duplicateAyahIds + vr.duplicateSurahAyahPairs} &bull;
    <strong>Missing Texts:</strong> ${vr.missingEnglishCount}<br/>
    <strong>Storage:</strong> ${stg.importedCount} imported, ${stg.downloadedCount} downloaded, ${stg.renderedCount} rendered (${(
    stg.totalBytes /
    (1024 * 1024)
  ).toFixed(2)} MB)
  `;
}

function renderAll() {
  applyTheme();
  renderTopbar();
  renderHome();
  renderWallpapers();
  renderQuranLibrary();
  renderFavorites();
  renderSettings();
}

async function refreshState() {
  state = await api('/api/state');
  renderAll();
}

async function updateSettings(patch) {
  await api('/api/settings', { method: 'POST', body: JSON.stringify(patch) });
  await refreshState();
}

async function updateStyle(patch) {
  await api('/api/style', { method: 'POST', body: JSON.stringify(patch) });
  await refreshState();
  if (!document.getElementById('modal-editor').classList.contains('hidden')) {
    renderEditorModal();
  }
}

async function toggleFavoriteAyah(ayahId) {
  await api('/api/favorites/ayah', { method: 'POST', body: JSON.stringify({ ayahId }) });
  await refreshState();
}

async function selectManualVerse(surahId, ayahNumber) {
  await api('/api/verse/select', {
    method: 'POST',
    body: JSON.stringify({ surahId, ayahNumber }),
  });
  await refreshState();
  showToast(`Active verse set to ${surahId}:${ayahNumber}`);
}

async function toggleFavoriteWallpaper(id) {
  await api('/api/wallpapers/favorite', { method: 'POST', body: JSON.stringify({ id }) });
  await refreshState();
}

function copyVerse(ayah) {
  const ref = `Surah ${ayah.surahNameEnglish || ayah.surahId} ${ayah.surahId}:${ayah.ayahNumber}`;
  const text = `"${ayah.englishTranslation}"\n— ${ref}`;
  navigator.clipboard?.writeText(text).then(
    () => showToast('Verse copied to clipboard.'),
    () => showToast(ref)
  );
}

function openWallpaperPreviewModal(wpId) {
  const wp = state.wallpapers.find((w) => w.id === wpId) || state.activeWallpaper;
  if (!wp) return;
  previewContext = { wallpaperId: wp.id, showOverlay: true };
  renderPreviewModal();
  document.getElementById('modal-fullscreen').classList.remove('hidden');
}

function renderPreviewModal() {
  const wp = state.wallpapers.find((w) => w.id === previewContext.wallpaperId) || state.activeWallpaper;
  if (!wp) return;
  document.getElementById('modal-preview-title').textContent = wp.wallpaperName;
  document.getElementById('modal-preview-sub').textContent = wp.wallpaperCategory;
  document.getElementById('btn-modal-toggle-overlay').textContent = previewContext.showOverlay ? 'Verse On' : 'Clean';

  const stage = document.getElementById('modal-preview-stage');
  stage.innerHTML = '<div id="modal-lock-mockup"></div>';
  renderLockMockup(
    document.getElementById('modal-lock-mockup'),
    wp,
    state.currentAyah,
    state.styleConfig,
    false,
    previewContext.showOverlay
  );

  const actions = document.getElementById('modal-preview-actions');
  actions.innerHTML = `
    <button class="btn-outline" id="m-btn-dl" type="button">↓ Download</button>
    <button class="btn-outline" id="m-btn-fav" type="button">${wp.isFavorite ? '♥ Favorited' : '♡ Favorite'}</button>
    ${wp.isImported ? '<button class="btn-outline" id="m-btn-del" type="button">🗑 Delete</button>' : ''}
    <button class="btn-primary" id="m-btn-set" type="button">✓ Set &amp; Apply</button>
  `;

  document.getElementById('m-btn-dl').onclick = async () => {
    const res = await api('/api/wallpapers/download', { method: 'POST', body: JSON.stringify({ id: wp.id }) });
    const a = document.createElement('a');
    a.href = res.downloadUrl;
    a.download = wp.filename;
    a.click();
    await refreshState();
    showToast(`Saved "${wp.wallpaperName}" to offline cache.`);
  };

  document.getElementById('m-btn-fav').onclick = async () => {
    await toggleFavoriteWallpaper(wp.id);
    renderPreviewModal();
  };

  if (wp.isImported) {
    document.getElementById('m-btn-del').onclick = async () => {
      await api(`/api/wallpapers/${encodeURIComponent(wp.id)}`, { method: 'DELETE' });
      document.getElementById('modal-fullscreen').classList.add('hidden');
      await refreshState();
      showToast('Imported wallpaper deleted.');
    };
  }

  document.getElementById('m-btn-set').onclick = async () => {
    await api('/api/wallpapers/select', { method: 'POST', body: JSON.stringify({ id: wp.id }) });
    const applied = await api('/api/wallpaper/render', {
      method: 'POST',
      body: JSON.stringify({ applyToWindows: true }),
    });
    document.getElementById('modal-fullscreen').classList.add('hidden');
    await refreshState();
    showToast(applied.windowsResult?.message || 'Wallpaper updated!');
  };
}

function renderEditorModal() {
  const st = state.styleConfig;
  renderLockMockup(
    document.getElementById('editor-live-preview'),
    state.activeWallpaper,
    state.currentAyah,
    st,
    false,
    true
  );

  renderChoicePills(
    'editor-presets',
    state.presets.map((p) => ({ value: p.id, label: p.label })),
    st.presetId,
    (id) => {
      const preset = state.presets.find((p) => p.id === id);
      if (preset) updateStyle({ ...preset.config, presetId: preset.id });
    }
  );
  renderChoicePills(
    'editor-en-font',
    [
      { value: 'playfair', label: 'Playfair Display' },
      { value: 'lora', label: 'Lora' },
      { value: 'inter', label: 'Inter' },
    ],
    st.englishFont,
    (v) => updateStyle({ englishFont: v, presetId: 'custom' })
  );
  renderChoicePills(
    'editor-align',
    [
      { value: 'left', label: 'Left' },
      { value: 'center', label: 'Center' },
      { value: 'right', label: 'Right' },
    ],
    st.textAlignment,
    (v) => updateStyle({ textAlignment: v, presetId: 'custom' })
  );
  renderChoicePills(
    'editor-pos',
    [
      { value: 'top', label: 'Top' },
      { value: 'center', label: 'Center' },
      { value: 'bottom', label: 'Bottom' },
    ],
    st.textPosition,
    (v) => updateStyle({ textPosition: v, presetId: 'custom' })
  );

  document.getElementById('lbl-en-size').textContent = st.englishFontSize;
  document.getElementById('rng-en-size').value = st.englishFontSize;
  document.getElementById('lbl-voffset').textContent = st.verticalOffsetPercent;
  document.getElementById('rng-voffset').value = st.verticalOffsetPercent;
  document.getElementById('lbl-linespace').textContent = Number(st.lineSpacing).toFixed(1);
  document.getElementById('rng-linespace').value = st.lineSpacing;
  document.getElementById('lbl-bgop').textContent = Math.round(st.textBackgroundOpacity * 100);
  document.getElementById('rng-bgop').value = st.textBackgroundOpacity;
  document.getElementById('chk-show-ref').checked = st.showReference;
  document.getElementById('chk-shadow').checked = st.shadowEnabled;

  const renderSwatches = (id, current, key) => {
    const el = document.getElementById(id);
    el.innerHTML = COLOR_SWATCHES.map(
      (c) =>
        `<button class="swatch ${current === c ? 'active' : ''}" style="background:${c};" data-c="${c}" type="button"></button>`
    ).join('');
    el.querySelectorAll('.swatch').forEach((b) => {
      b.onclick = () => updateStyle({ [key]: b.getAttribute('data-c'), presetId: 'custom' });
    });
  };
  renderSwatches('editor-en-colors', st.textColor, 'textColor');
}

function updateImportPreviewTransform() {
  const img = document.getElementById('import-crop-img');
  const stageW = 240;
  const stageH = 426;
  const ratio = importState.naturalW / Math.max(1, importState.naturalH);
  const baseW = ratio > stageW / stageH ? stageH * ratio : stageW;
  const baseH = ratio > stageW / stageH ? stageH : stageW / ratio;
  const dispW = baseW * importState.zoom;
  const dispH = baseH * importState.zoom;

  const maxX = Math.max(0, (dispW - stageW) / 2);
  const maxY = Math.max(0, (dispH - stageH) / 2);
  importState.offsetX = Math.max(-maxX, Math.min(maxX, importState.offsetX));
  importState.offsetY = Math.max(-maxY, Math.min(maxY, importState.offsetY));

  img.style.width = `${dispW}px`;
  img.style.height = `${dispH}px`;
  img.style.transform = `translate(${importState.offsetX}px, ${importState.offsetY}px)`;
}

function bindEvents() {
  // Navigation
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.onclick = () => {
      const target = btn.getAttribute('data-view');
      currentView = target;
      document.querySelectorAll('.nav-item').forEach((n) => n.classList.toggle('active', n === btn));
      document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${target}`));
    };
  });

  // Close modal bindings
  document.querySelectorAll('[data-close]').forEach((el) => {
    el.onclick = () => document.getElementById(el.getAttribute('data-close')).classList.add('hidden');
  });

  document.getElementById('btn-toggle-auto').onclick = () =>
    updateSettings({ autoUpdateEnabled: !state.settings.autoUpdateEnabled });

  document.getElementById('btn-theme-quick').onclick = () =>
    updateSettings({ themeMode: document.body.getAttribute('data-theme') === 'dark' ? 'light' : 'dark' });

  // Home Actions
  document.getElementById('btn-home-fav').onclick = () => state.currentAyah && toggleFavoriteAyah(state.currentAyah.id);
  document.getElementById('btn-home-share').onclick = () => state.currentAyah && copyVerse(state.currentAyah);
  document.getElementById('btn-home-next').onclick = async () => {
    await api('/api/verse/next', { method: 'POST', body: JSON.stringify({}) });
    await refreshState();
  };

  document.getElementById('btn-open-fullscreen-preview').onclick = () =>
    openWallpaperPreviewModal(state.activeWallpaperId);
  document.getElementById('btn-preview-modal').onclick = () =>
    openWallpaperPreviewModal(state.activeWallpaperId);

  document.getElementById('btn-apply-windows').onclick = async () => {
    const res = await api('/api/wallpaper/render', {
      method: 'POST',
      body: JSON.stringify({ applyToWindows: true }),
    });
    showToast(res.windowsResult?.message || 'Wallpaper rendered & applied!');
  };

  // Topic / Verse Source Filter Modal
  document.getElementById('btn-open-filter').onclick = () => {
    const list = document.getElementById('filter-options-list');
    const f = state.settings.verseFilter;
    list.innerHTML = `
      <button class="filter-item ${f.type === 'all' ? 'active' : ''}" data-ft="all" type="button">
        <strong>Complete Quran (All 6,236 Ayahs)</strong><div class="muted small">Non-repeating selection across 114 Surahs</div>
      </button>
      <button class="filter-item ${f.type === 'favorites' ? 'active' : ''}" data-ft="favorites" type="button">
        <strong>My Favorite Verses</strong><div class="muted small">Rotate among verses you have saved</div>
      </button>
      <div class="muted small" style="margin-top:8px;">${escapeHtml(state.topicAttribution)}</div>
      ${state.topics
        .map(
          (t) => `
        <button class="filter-item ${f.type === 'topic' && f.topicId === t.id ? 'active' : ''}" data-topic="${escapeHtml(t.id)}" type="button">
          <strong>${escapeHtml(t.name)}</strong><div class="muted small">${escapeHtml(t.description)}</div>
        </button>
      `
        )
        .join('')}
    `;
    list.querySelectorAll('.filter-item').forEach((btn) => {
      btn.onclick = async () => {
        const ft = btn.getAttribute('data-ft');
        const topicId = btn.getAttribute('data-topic');
        const nextFilter = topicId ? { type: 'topic', topicId } : { type: ft };
        await updateSettings({ verseFilter: nextFilter });
        await api('/api/verse/next', { method: 'POST', body: JSON.stringify({}) });
        document.getElementById('modal-filter').classList.add('hidden');
        await refreshState();
      };
    });
    document.getElementById('modal-filter').classList.remove('hidden');
  };

  // Preview Modal toggle overlay
  document.getElementById('btn-modal-toggle-overlay').onclick = () => {
    previewContext.showOverlay = !previewContext.showOverlay;
    renderPreviewModal();
  };

  // Editor Modal
  document.getElementById('btn-open-editor').onclick = () => {
    renderEditorModal();
    document.getElementById('modal-editor').classList.remove('hidden');
  };
  document.getElementById('btn-editor-reset').onclick = () => updateStyle({ reset: true });
  document.getElementById('rng-en-size').oninput = (e) => updateStyle({ englishFontSize: Number(e.target.value), presetId: 'custom' });
  document.getElementById('rng-voffset').oninput = (e) => updateStyle({ verticalOffsetPercent: Number(e.target.value), presetId: 'custom' });
  document.getElementById('rng-linespace').oninput = (e) => updateStyle({ lineSpacing: Number(e.target.value), presetId: 'custom' });
  document.getElementById('rng-bgop').oninput = (e) => updateStyle({ textBackgroundOpacity: Number(e.target.value), presetId: 'custom' });
  document.getElementById('chk-show-ref').onchange = (e) => updateStyle({ showReference: e.target.checked, presetId: 'custom' });
  document.getElementById('chk-shadow').onchange = (e) => updateStyle({ shadowEnabled: e.target.checked, presetId: 'custom' });
  document.getElementById('btn-editor-apply').onclick = async () => {
    const res = await api('/api/wallpaper/render', {
      method: 'POST',
      body: JSON.stringify({ applyToWindows: true }),
    });
    document.getElementById('modal-editor').classList.add('hidden');
    showToast(res.windowsResult?.message || 'Customized wallpaper applied!');
  };

  // Local Wallpaper Import
  document.getElementById('input-import-file').onchange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = document.getElementById('import-crop-img');
      img.onload = () => {
        importState = {
          dataUrl,
          fileName: file.name,
          naturalW: img.naturalWidth || 1080,
          naturalH: img.naturalHeight || 1920,
          zoom: 1,
          offsetX: 0,
          offsetY: 0,
          dragging: false,
          startX: 0,
          startY: 0,
        };
        document.getElementById('import-name-input').value = file.name.replace(/\.[^.]+$/, '') || 'My Custom Wallpaper';
        updateImportPreviewTransform();
        document.getElementById('modal-import').classList.remove('hidden');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const cropStage = document.getElementById('import-crop-stage');
  cropStage.onmousedown = (e) => {
    importState.dragging = true;
    importState.startX = e.clientX - importState.offsetX;
    importState.startY = e.clientY - importState.offsetY;
  };
  window.addEventListener('mousemove', (e) => {
    if (!importState.dragging) return;
    importState.offsetX = e.clientX - importState.startX;
    importState.offsetY = e.clientY - importState.startY;
    updateImportPreviewTransform();
  });
  window.addEventListener('mouseup', () => {
    importState.dragging = false;
  });

  document.getElementById('btn-crop-zoom-in').onclick = () => {
    importState.zoom = Math.min(3, importState.zoom + 0.25);
    updateImportPreviewTransform();
  };
  document.getElementById('btn-crop-zoom-out').onclick = () => {
    importState.zoom = Math.max(1, importState.zoom - 0.25);
    updateImportPreviewTransform();
  };
  document.getElementById('btn-crop-center').onclick = () => {
    importState.zoom = 1;
    importState.offsetX = 0;
    importState.offsetY = 0;
    updateImportPreviewTransform();
  };

  document.getElementById('btn-save-import').onclick = async () => {
    const stageW = 240;
    const stageH = 426;
    const ratio = importState.naturalW / Math.max(1, importState.naturalH);
    const baseW = ratio > stageW / stageH ? stageH * ratio : stageW;
    const baseH = ratio > stageW / stageH ? stageH : stageW / ratio;
    const dispW = baseW * importState.zoom;
    const dispH = baseH * importState.zoom;
    const visibleLeft = (dispW - stageW) / 2 - importState.offsetX;
    const visibleTop = (dispH - stageH) / 2 - importState.offsetY;
    const scaleX = importState.naturalW / dispW;
    const scaleY = importState.naturalH / dispH;

    await api('/api/wallpapers/import', {
      method: 'POST',
      body: JSON.stringify({
        dataUrl: importState.dataUrl,
        fileName: importState.fileName,
        wallpaperName: document.getElementById('import-name-input').value,
        isFavorite: document.getElementById('import-fav-chk').checked,
        setActive: true,
        crop: {
          left: Math.max(0, visibleLeft * scaleX),
          top: Math.max(0, visibleTop * scaleY),
          width: Math.min(importState.naturalW, stageW * scaleX),
          height: Math.min(importState.naturalH, stageH * scaleY),
        },
      }),
    });
    document.getElementById('modal-import').classList.add('hidden');
    await refreshState();
    showToast('Imported wallpaper saved and set active!');
  };

  // Quran Library
  document.getElementById('btn-mode-surahs').onclick = () => {
    quranSearchMode = 'surahs';
    currentSurahDetail = null;
    document.getElementById('btn-mode-surahs').classList.add('active');
    document.getElementById('btn-mode-ayahs').classList.remove('active');
    renderQuranLibrary();
  };
  document.getElementById('btn-mode-ayahs').onclick = () => {
    quranSearchMode = 'ayahs';
    currentSurahDetail = null;
    document.getElementById('btn-mode-ayahs').classList.add('active');
    document.getElementById('btn-mode-surahs').classList.remove('active');
    renderQuranLibrary();
  };
  document.getElementById('quran-search-input').oninput = () => renderQuranLibrary();
  document.getElementById('btn-back-surahs').onclick = () => {
    currentSurahDetail = null;
    renderQuranLibrary();
  };
  document.getElementById('btn-filter-this-surah').onclick = async () => {
    if (!currentSurahDetail) return;
    await updateSettings({ verseFilter: { type: 'surah', surahId: currentSurahDetail.surah.id } });
    showToast(`Lock screen filter set to Surah ${currentSurahDetail.surah.nameEnglish}`);
  };

  // Favorites
  document.getElementById('btn-fav-verses-tab').onclick = () => {
    favTab = 'verses';
    document.getElementById('btn-fav-verses-tab').classList.add('active');
    document.getElementById('btn-fav-wps-tab').classList.remove('active');
    renderFavorites();
  };
  document.getElementById('btn-fav-wps-tab').onclick = () => {
    favTab = 'wallpapers';
    document.getElementById('btn-fav-wps-tab').classList.add('active');
    document.getElementById('btn-fav-verses-tab').classList.remove('active');
    renderFavorites();
  };
  document.getElementById('fav-search-input').oninput = () => renderFavorites();

  // Settings
  document.getElementById('set-auto-enabled').onchange = (e) =>
    updateSettings({ autoUpdateEnabled: e.target.checked });
  document.getElementById('set-notif-enabled').onchange = async (e) => {
    if (e.target.checked && 'Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    await updateSettings({ notificationsEnabled: e.target.checked });
  };
  document.getElementById('set-notif-time').onchange = (e) => {
    const [h, m] = e.target.value.split(':').map(Number);
    updateSettings({ reminderHour: h, reminderMinute: m });
  };
  document.getElementById('btn-test-notif').onclick = async () => {
    if ('Notification' in window) {
      if (Notification.permission === 'default') await Notification.requestPermission();
      if (Notification.permission === 'granted' && state.currentAyah) {
        new Notification(`Surah ${state.currentAyah.surahNameEnglish} ${state.currentAyah.surahId}:${state.currentAyah.ayahNumber}`, {
          body: state.currentAyah.englishTranslation,
        });
        showToast('Sent daily reminder notification.');
        return;
      }
    }
    showToast(`Daily Reminder: ${state.currentAyah?.englishTranslation || ''}`);
  };
  document.getElementById('btn-revalidate-db').onclick = async () => {
    const res = await api('/api/database/revalidate', { method: 'POST', body: JSON.stringify({}) });
    state.validationReport = res.validationReport;
    renderSettings();
    showToast(
      `Verified ${res.validationReport.surahCount} Surahs & ${res.validationReport.ayahCount} Ayahs.`
    );
  };
  document.getElementById('btn-clear-cache').onclick = async () => {
    await api('/api/storage/clear-cache', { method: 'POST', body: JSON.stringify({}) });
    await refreshState();
    showToast('Rendered & downloaded cache cleared.');
  };

  // Live SSE updates from Node.js background watcher
  const evt = new EventSource('/api/events');
  evt.addEventListener('state-updated', () => refreshState());
  evt.addEventListener('daily-reminder', (e) => {
    const payload = JSON.parse(e.data);
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(payload.title, { body: payload.body });
    }
    showToast(`${payload.title}: ${payload.body}`);
  });
}

(async () => {
  bindEvents();
  await refreshState();
})();
