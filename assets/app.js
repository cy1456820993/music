/* =========================================================
   我的音乐 —— 单页音乐播放器
   数据来源：GitHub 仓库 songs/ 文件夹
   ========================================================= */
(function () {
  'use strict';

  const CFG = window.CONFIG || {};
  const AUDIO_EXT = /\.(mp3|m4a|aac|wav|flac|ogg|opus|aiff)$/i;

  /* ---------------- 元素 ---------------- */
  const $ = (id) => document.getElementById(id);
  const lockScreen = $('lockScreen'), app = $('app');
  const lockForm = $('lockForm'), passInput = $('passInput'), lockError = $('lockError');
  const songList = $('songList'), emptyState = $('emptyState'), loadingState = $('loadingState');
  const searchInput = $('searchInput'), songCount = $('songCount');
  const miniPlayer = $('miniPlayer'), miniTitle = $('miniTitle'), miniArtist = $('miniArtist');
  const miniPlay = $('miniPlay'), miniNext = $('miniNext'), miniProgressBar = $('miniProgressBar');
  const playerSheet = $('playerSheet');
  const playerTitle = $('playerTitle'), playerArtist = $('playerArtist'), coverBig = $('coverBig');
  const seekBar = $('seekBar'), curTime = $('curTime'), durTime = $('durTime');
  const btnPlay = $('btnPlay'), btnPrev = $('btnPrev'), btnNext = $('btnNext');
  const btnShuffle = $('btnShuffle'), btnRepeat = $('btnRepeat'), playModeText = $('playModeText');
  const audio = $('audio');

  /* ---------------- 图标 ---------------- */
  const ICON = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.4 4.6c-.9-.55-2.05.1-2.05 1.16v12.48c0 1.06 1.15 1.71 2.05 1.16l10.3-6.24a1.36 1.36 0 0 0 0-2.32L8.4 4.6z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="4.5" width="4" height="15" rx="1.3"/><rect x="13.5" y="4.5" width="4" height="15" rx="1.3"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="4.5" y="5" width="2.6" height="14" rx="1.2"/><path d="M19.5 6.1v11.8c0 1-1.13 1.6-1.94 1.03l-8.4-5.9a1.24 1.24 0 0 1 0-2.06l8.4-5.9c.81-.57 1.94.03 1.94 1.03z"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="16.9" y="5" width="2.6" height="14" rx="1.2"/><path d="M4.5 6.1v11.8c0 1 1.13 1.6 1.94 1.03l8.4-5.9a1.24 1.24 0 0 0 0-2.06l-8.4-5.9C5.63 4.5 4.5 5.1 4.5 6.1z"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5h3.6c1.1 0 2.1.55 2.7 1.47l5.4 8.06c.6.92 1.6 1.47 2.7 1.47H21"/><path d="M3 17.5h3.6c1.1 0 2.1-.55 2.7-1.47l.9-1.34"/><path d="M14 9.3l.7-1.33c.6-.92 1.6-1.47 2.7-1.47H21"/><path d="M18.6 3.6 21 6.5l-2.4 2.9M18.6 14.6 21 17.5l-2.4 2.9"/></svg>',
    repeat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3.5 20.5 7 17 10.5"/><path d="M3.5 12V10a3 3 0 0 1 3-3h13.8"/><path d="M7 20.5 3.5 17 7 13.5"/><path d="M20.5 12v2a3 3 0 0 1-3 3H3.7"/></svg>',
    repeatOne: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3.5 20.5 7 17 10.5"/><path d="M3.5 12V10a3 3 0 0 1 3-3h13.8"/><path d="M7 20.5 3.5 17 7 13.5"/><path d="M20.5 12v2a3 3 0 0 1-3 3H3.7"/><path d="M11.4 10.6l1.5-1v5"/></svg>'
  };

  function setIcon(el, name) {
    if (!el || !ICON[name]) return;
    el.innerHTML = '<span class="ico">' + ICON[name] + '</span>';
  }

  function applyStaticIcons() {
    document.querySelectorAll('[data-icon]').forEach((el) => {
      if (el.id === 'btnPlay' || el.id === 'miniPlay') return; // 播放按钮由状态机控制
      setIcon(el, el.getAttribute('data-icon'));
    });
    setIcon(btnPlay, 'play');
    setIcon(miniPlay, 'play');
  }

  /* ---------------- 状态 ---------------- */
  const state = {
    songs: [],        // 全部歌曲
    queue: [],        // 当前播放顺序（原始索引数组）
    filtered: [],     // 搜索过滤后的列表
    index: -1,        // 当前在 queue 中的位置
    shuffle: false,
    repeat: 'all',    // all | one | off
    seeking: false,
    loading: false,
    errorMsg: ''      // 读取失败时的提示
  };

  const LS = {
    get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
    del: (k) => { try { localStorage.removeItem(k); } catch (e) {} }
  };

  /* ---------------- 工具 ---------------- */
  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ':' + (s < 10 ? '0' + s : s);
  }

  async function sha256(text) {
    if (!window.crypto || !window.crypto.subtle) throw new Error('当前环境不支持加密接口，请用 https 访问');
    const buf = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function parseName(fileName) {
    let base = fileName.replace(AUDIO_EXT, '');
    // 去掉开头的音轨号： "01 晴天" / "01.晴天" / "01-晴天"
    base = base.replace(/^\s*\d{1,3}\s*[-._、)）]\s*/, '').trim();
    if (base.includes(' - ')) {
      const i = base.indexOf(' - ');
      return { artist: base.slice(0, i).trim(), title: base.slice(i + 3).trim() };
    }
    return { artist: '', title: base };
  }

  /* ---------------- 歌曲列表读取 ---------------- */
  // 没填 repo 时，按 GitHub Pages 的地址自动猜：https://用户名.github.io/仓库名/
  function resolveRepo() {
    const cfgRepo = (CFG.repo || '').trim();
    if (cfgRepo && !/YOUR_NAME/i.test(cfgRepo) && cfgRepo.includes('/')) return cfgRepo;
    const m = location.hostname.match(/^([^.]+)\.github\.io$/i);
    if (!m) return null;
    const seg = location.pathname.split('/').filter(Boolean)[0];
    if (!seg) return null;
    return m[1] + '/' + seg;
  }

  async function fromManifest() {
    try {
      const res = await fetch('./songs/songs.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return null;
      const json = await res.json();
      const arr = Array.isArray(json) ? json : json.songs;
      if (!Array.isArray(arr) || !arr.length) return null;
      return arr
        .filter((s) => s && (s.file || s.url))
        .map((s) => ({
          file: s.file || '',
          url: s.url || '',
          title: s.title || parseName(s.file || '').title,
          artist: s.artist || '未知歌手',
          album: s.album || '',
          dur: s.duration || 0
        }));
    } catch (e) {
      return null;
    }
  }

  async function fromGitHubApi() {
    const repo = resolveRepo();
    if (!repo) throw new Error('没猜到仓库地址：请打开 assets/config.js 把 repo 填成 "你的用户名/仓库名"');
    const branch = CFG.branch || 'main';
    const dir = CFG.musicDir || 'songs';
    const url = 'https://api.github.com/repos/' + repo + '/contents/' +
      encodeURIComponent(dir).replace(/%2F/g, '/') + '?ref=' + encodeURIComponent(branch);
    const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
    if (res.status === 404) throw new Error('仓库或 songs 文件夹不存在，请检查 config.js 里的 repo / branch');
    if (res.status === 403) throw new Error('GitHub 接口请求过于频繁，请过几分钟再刷新');
    if (!res.ok) throw new Error('读取歌曲列表失败（HTTP ' + res.status + '）');
    const list = await res.json();
    if (!Array.isArray(list)) throw new Error('songs 路径不是文件夹');
    return list
      .filter((it) => it.type === 'file' && AUDIO_EXT.test(it.name))
      .map((it) => {
        const p = parseName(it.name);
        return { file: it.name, url: '', title: p.title, artist: p.artist || '未知歌手', album: '', dur: 0, size: it.size };
      })
      .sort((a, b) => a.file.localeCompare(b.file, 'zh-Hans-CN', { numeric: true }));
  }

  async function loadSongs(force) {
    if (state.loading) return;
    state.loading = true;
    state.errorMsg = '';
    loadingState.classList.remove('hidden');
    emptyState.classList.add('hidden');

    try {
      // 先看本地缓存
      const cached = LS.get('m_songs', '');
      const cachedAt = Number(LS.get('m_songs_at', 0));
      if (!force && cached) {
        try {
          const arr = JSON.parse(cached);
          if (Array.isArray(arr) && arr.length && Date.now() - cachedAt < (CFG.listCacheMs || 600000)) {
            state.songs = arr;
            return; // 由 finally 统一渲染
          }
        } catch (e) {}
      }

      let songs = await fromManifest();
      if (!songs) songs = await fromGitHubApi();

      state.songs = songs;
      LS.set('m_songs', JSON.stringify(songs));
      LS.set('m_songs_at', String(Date.now()));
    } catch (err) {
      state.songs = [];
      state.errorMsg = err.message || String(err);
    } finally {
      state.loading = false;
      loadingState.classList.add('hidden');
      afterLoad();
    }
  }

  function afterLoad() {
    state.filtered = state.songs.slice();
    buildQueue(false);
    renderList();
    if (state.songs.length) {
      // 恢复上次播放位置（不自动播放）
      const last = Number(LS.get('m_last', -1));
      if (last >= 0 && last < state.songs.length) {
        state.index = last;
        setNowPlaying(state.songs[last], false);
      }
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ---------------- 渲染 ---------------- */
  function renderList() {
    const kw = searchInput.value.trim().toLowerCase();
    state.filtered = kw
      ? state.songs.filter((s) => (s.title + ' ' + s.artist + ' ' + (s.album || '')).toLowerCase().includes(kw))
      : state.songs.slice();

    songCount.textContent = state.filtered.length + ' 首';
    songList.innerHTML = '';

    const frag = document.createDocumentFragment();
    state.filtered.forEach((song, i) => {
      const li = document.createElement('li');
      li.className = 'song-item';
      const cur = getCurrent();
      if (cur && cur.file === song.file && cur.title === song.title) li.classList.add('playing');
      li.innerHTML =
        '<span class="song-idx">' + (i + 1) + '</span>' +
        '<span class="song-info">' +
          '<p class="song-title">' + escapeHtml(song.title) + '</p>' +
          '<p class="song-artist">' + escapeHtml(song.artist || '未知歌手') + '</p>' +
        '</span>' +
        '<span class="song-dur">' + (song.dur ? fmt(song.dur) : '') + '</span>';
      li.addEventListener('click', () => {
        const qIdx = state.songs.findIndex((s) => s.file === song.file && s.title === song.title);
        if (qIdx < 0) return;
        buildQueue(false);
        const pos = state.queue.indexOf(qIdx);
        state.index = pos >= 0 ? pos : 0;
        playCurrent();
      });
      frag.appendChild(li);
    });
    songList.appendChild(frag);

    const has = state.filtered.length > 0;
    emptyState.classList.toggle('hidden', has || state.loading);
    if (!has && !state.loading) {
      if (state.errorMsg) {
        emptyState.innerHTML = '<p>读取不到歌曲</p><p class="empty-sub">' + escapeHtml(state.errorMsg) + '</p>';
      } else if (state.songs.length) {
        emptyState.innerHTML = '<p>没有匹配的歌曲</p><p class="empty-sub">换个关键词试试</p>';
      } else {
        emptyState.innerHTML = '<p>还没有歌曲</p><p class="empty-sub">把 mp3 上传到仓库的 <code>songs/</code> 文件夹，然后点右上角 ⟳ 刷新</p>';
      }
    }
  }

  function buildQueue(shuffle) {
    const idxs = state.filtered.map((s) => state.songs.indexOf(s));
    state.queue = shuffle ? shuffleArr(idxs) : idxs;
  }

  function shuffleArr(a) {
    const arr = a.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function getCurrent() {
    if (state.index < 0 || state.index >= state.queue.length) return null;
    return state.songs[state.queue[state.index]] || null;
  }

  function songUrl(song) {
    if (song.url) return song.url;
    return './' + (CFG.musicDir || 'songs') + '/' + encodeURIComponent(song.file);
  }

  /* ---------------- 播放 ---------------- */
  function playCurrent() {
    const song = getCurrent();
    if (!song) return;
    audio.src = songUrl(song);
    audio.play().catch((e) => {
      console.warn('播放被拦截', e);
    });
    setNowPlaying(song, true);
    updateMediaSession(song);
    LS.set('m_last', String(state.songs.indexOf(song)));
    renderList();
  }

  function setNowPlaying(song, playing) {
    const site = CFG.siteTitle || '我的音乐';
    miniTitle.textContent = song.title;
    miniArtist.textContent = song.artist || '';
    playerTitle.textContent = song.title;
    playerArtist.textContent = song.artist || '';
    coverBig.textContent = (song.title || '♪').trim().charAt(0) || '♪';
    miniPlayer.classList.remove('hidden');
    document.title = playing ? song.title + ' · ' + site : site;
  }

  function togglePlay() {
    // 还没加载过任何歌曲时才从第一首开始
    if (!audio.src) {
      if (state.filtered.length) { buildQueue(false); state.index = 0; playCurrent(); }
      return;
    }
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
  }

  function next(auto) {
    if (!state.queue.length) return;
    if (state.repeat === 'one' && auto) {
      audio.currentTime = 0;
      audio.play().catch(() => {});
      return;
    }
    if (state.index + 1 >= state.queue.length) {
      if (state.repeat === 'off' && auto) { audio.pause(); return; }
      state.index = 0;
      if (state.shuffle) { buildQueue(true); state.index = 0; }
    } else {
      state.index++;
    }
    playCurrent();
  }

  function prev() {
    if (!state.queue.length) return;
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    if (state.index - 1 < 0) state.index = state.queue.length - 1;
    else state.index--;
    playCurrent();
  }

  function updateMediaSession(song) {
    if (!('mediaSession' in navigator)) return;
    const art = new URL('./icons/icon-512.png', location.href).href;
    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: song.title,
        artist: song.artist || '未知歌手',
        album: song.album || CFG.siteTitle || '我的音乐',
        artwork: [
          { src: art, sizes: '512x512', type: 'image/png' },
          { src: new URL('./icons/icon-192.png', location.href).href, sizes: '192x192', type: 'image/png' }
        ]
      });
    } catch (e) {}
  }

  /* ---------------- 进度 ---------------- */
  function syncProgress() {
    const d = audio.duration;
    if (!state.seeking && isFinite(d) && d > 0) {
      seekBar.value = Math.round((audio.currentTime / d) * 1000);
      miniProgressBar.style.width = ((audio.currentTime / d) * 100) + '%';
    }
    curTime.textContent = fmt(audio.currentTime);
    durTime.textContent = isFinite(d) && d > 0 ? fmt(d) : '0:00';
  }

  /* ---------------- 事件绑定 ---------------- */
  // 解锁
  lockForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = passInput.value;
    if (!val) return;
    try {
      const h = await sha256(val);
      if (h === String(CFG.passHash).toLowerCase()) {
        LS.set('m_auth', '1');
        lockScreen.classList.add('hidden');
        app.classList.remove('hidden');
        passInput.value = '';
        lockError.textContent = '';
        loadSongs(false);
        registerSW();
      } else {
        lockError.textContent = '口令不对，再试一次';
        passInput.value = '';
        passInput.focus();
      }
    } catch (err) {
      lockError.textContent = err.message;
    }
  });

  searchInput.addEventListener('input', () => {
    const cur = getCurrent();
    renderList();
    buildQueue(state.shuffle);
    if (cur) {
      const target = state.songs.indexOf(cur);
      const pos = state.queue.indexOf(target);
      state.index = pos >= 0 ? pos : -1;
    }
  });

  $('btnRefresh').addEventListener('click', () => {
    LS.del('m_songs'); LS.del('m_songs_at');
    loadSongs(true);
  });

  $('btnPlayAll').addEventListener('click', () => {
    if (!state.filtered.length) return;
    state.shuffle = false;
    updateModeUI();
    buildQueue(false);
    state.index = 0;
    playCurrent();
    openSheet();
  });

  $('btnShuffleAll').addEventListener('click', () => {
    if (!state.filtered.length) return;
    state.shuffle = true;
    updateModeUI();
    buildQueue(true);
    state.index = 0;
    playCurrent();
    openSheet();
  });

  // 迷你条
  miniPlayer.addEventListener('click', (e) => {
    if (e.target.closest('.mini-btn')) return;
    openSheet();
  });
  miniPlay.addEventListener('click', (e) => { e.stopPropagation(); togglePlay(); });
  miniNext.addEventListener('click', (e) => { e.stopPropagation(); next(false); });

  // 全屏播放器
  function openSheet() { playerSheet.classList.add('open'); }
  function closeSheet() { playerSheet.classList.remove('open'); }
  $('btnCollapse').addEventListener('click', closeSheet);
  $('sheetHandle').addEventListener('click', closeSheet);

  btnPlay.addEventListener('click', togglePlay);
  btnPrev.addEventListener('click', prev);
  btnNext.addEventListener('click', () => next(false));

  btnShuffle.addEventListener('click', () => {
    state.shuffle = !state.shuffle;
    const cur = getCurrent();
    buildQueue(state.shuffle);
    if (cur) {
      const p = state.queue.indexOf(state.songs.indexOf(cur));
      state.index = p >= 0 ? p : 0;
    }
    updateModeUI();
  });

  btnRepeat.addEventListener('click', () => {
    state.repeat = state.repeat === 'all' ? 'one' : state.repeat === 'one' ? 'off' : 'all';
    updateModeUI();
  });

  function updateModeUI() {
    btnShuffle.classList.toggle('active', state.shuffle);
    btnRepeat.classList.toggle('active', state.repeat !== 'off');
    setIcon(btnRepeat, state.repeat === 'one' ? 'repeatOne' : 'repeat');
    playModeText.textContent = (state.shuffle ? '随机' : '顺序') + ' · ' +
      (state.repeat === 'all' ? '列表循环' : state.repeat === 'one' ? '单曲循环' : '播完停止');
  }

  // 进度条拖动
  seekBar.addEventListener('input', () => {
    state.seeking = true;
    const d = audio.duration;
    if (isFinite(d) && d > 0) curTime.textContent = fmt((seekBar.value / 1000) * d);
  });
  seekBar.addEventListener('change', () => {
    const d = audio.duration;
    if (isFinite(d) && d > 0) audio.currentTime = (seekBar.value / 1000) * d;
    state.seeking = false;
  });

  // 音频事件
  audio.addEventListener('timeupdate', syncProgress);
  audio.addEventListener('durationchange', syncProgress);
  audio.addEventListener('loadedmetadata', syncProgress);
  audio.addEventListener('ended', () => next(true));
  audio.addEventListener('play', () => {
    setIcon(btnPlay, 'pause');
    setIcon(miniPlay, 'pause');
    coverBig.classList.remove('paused');
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
  });
  audio.addEventListener('pause', () => {
    setIcon(btnPlay, 'play');
    setIcon(miniPlay, 'play');
    coverBig.classList.add('paused');
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
  });
  audio.addEventListener('error', () => {
    if (!audio.src) return;
    miniArtist.textContent = '这首歌加载失败，可能文件过大或格式不支持';
  });

  // 锁屏 / 耳机按键
  if ('mediaSession' in navigator) {
    const actions = {
      play: () => a_play(),
      pause: () => audio.pause(),
      previoustrack: prev,
      nexttrack: () => next(false),
      seekbackward: (d) => { audio.currentTime = Math.max(0, audio.currentTime - (d.seekOffset || 10)); },
      seekforward: (d) => { audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + (d.seekOffset || 10)); },
      seekto: (d) => { if (d.seekTime != null) audio.currentTime = d.seekTime; }
    };
    function a_play() { audio.play().catch(() => {}); }
    Object.keys(actions).forEach((k) => {
      try { navigator.mediaSession.setActionHandler(k, actions[k]); } catch (e) {}
    });
  }

  /* ---------------- Service Worker ---------------- */
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  /* ---------------- 启动 ---------------- */
  (function init() {
    searchInput.value = '';
    applyStaticIcons();
    updateModeUI();
    if (LS.get('m_auth', '') === '1') {
      lockScreen.classList.add('hidden');
      app.classList.remove('hidden');
      loadSongs(false);
      registerSW();
    } else {
      setTimeout(() => passInput.focus(), 200);
    }
    // 顶部标题
    $('pageTitle').textContent = CFG.siteTitle || '音乐库';
    document.title = CFG.siteTitle || '我的音乐';
  })();
})();