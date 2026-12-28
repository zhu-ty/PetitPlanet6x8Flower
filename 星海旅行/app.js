(function () {
  'use strict';

  const D = window.STARSEA_DATA;
  if (!D) return alert('data.js 没加载成功，请确认文件和 index.html 在同一个文件夹。');

  const STORE_KEY = 'xbgd-starsea-opened-v1';
  const ISLANDS = D.islands;
  const TOTAL = ISLANDS.length;
  const CARD_TOTAL = ISLANDS.filter(i => i.card).length;
  const TOTAL_DRIFT = 14;

  const opened = {};              // id -> true
  let filter = { region: 'all', type: 'all', q: '', onlyOpen: false };
  let saveTimer = null;

  const els = {
    regionFilter: document.getElementById('region-filter'),
    typeFilter: document.getElementById('type-filter'),
    search: document.getElementById('search'),
    onlyOpen: document.getElementById('only-unopened'),
    grid: document.getElementById('island-grid'),
    noResult: document.getElementById('no-result'),
    filterCount: document.getElementById('filter-count'),
    bar: document.getElementById('bar-fill'),
    statOpen: document.getElementById('stat-open'),
    statCard: document.getElementById('stat-card'),
    statLeft: document.getElementById('stat-left'),
    saveState: document.getElementById('save-state'),
    toast: document.getElementById('toast'),
    mapTabs: document.getElementById('map-tabs'),
    mapImg: document.getElementById('map-img'),
    mapCap: document.getElementById('map-cap'),
    regionInfo: document.getElementById('region-info'),
    routeList: document.getElementById('route-list'),
    exclusiveTable: document.getElementById('exclusive-table'),
    faqList: document.getElementById('faq-list')
  };

  /* ---------- 小工具 ---------- */
  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const pad2 = n => String(n).padStart(2, '0');
  const icon = n => n;             // 预留：以后可以换成图标路径

  function seedBadge(i) {
    if (i.seedType === 'tri') return '3 色各 5';
    if (i.seedType === 'single') return '20 颗';
    return '红/白各 5';
  }

  function searchText(i) {
    const r = D.regions[i.region] || {};
    return [i.name, i.card || '无创想卡', i.flower, i.flowerRich, i.flowerAbund,
      i.tree, i.seeds, i.type, r.name, r.short]
      .join(' ').toLowerCase();
  }

  // 星海花：普通花 + 丰富 / 丰饶才长的花色（玩法岛没有等级之分，两栏为空）
  function flowerHTML(i) {
    let h = i.flower ? esc(i.flower) : '';
    if (i.flowerRich) {
      h += '<span class="fl-tier rich"><em>丰富</em>' + esc(i.flowerRich) + '</span>';
    }
    if (i.flowerAbund) {
      h += '<span class="fl-tier bounty"><em>丰饶</em>' + esc(i.flowerAbund) + '</span>';
    }
    return h || '无';
  }

  /* ---------- 渲染岛屿卡片 ---------- */
  function cardHTML(i) {
    const card = i.card
      ? '<b>' + esc(i.card) + '</b>'
      : '<b>无创想卡</b>（只给花种）';
    return (
      '<article class="island-card" data-id="' + i.id + '" data-region="' + i.region +
      '" data-type="' + esc(i.type) + '" data-search="' + esc(searchText(i)) + '">' +
      '<div class="ic-head">' +
      '<span class="ic-no">' + pad2(i.no) + '</span>' +
      '<h3 class="ic-name" title="' + esc((D.regions[i.region] || {}).name + ' · ' + i.name) + '">' +
      esc(i.name) + '</h3>' +
      '<span class="region-pill r-' + i.region + '">' + esc((D.regions[i.region] || {}).short || '') + '</span>' +
      '<span class="type-badge" data-type="' + esc(i.type) + '">' + esc(i.type) + '</span>' +
      (i.deep ? '<span class="deep-badge">深层</span>' : '') +
      '</div>' +
      '<label class="open-row" title="每个岛的丰饶宝箱只能开一次">' +
      '<input type="checkbox" data-id="' + i.id + '">' +
      '<span class="open-text">一次性宝箱 ' + card + '</span>' +
      '<span class="open-state">未开</span>' +
      '</label>' +
      '<dl class="facts">' +
      '<div class="fact"><dt>星海花</dt><dd>' + flowerHTML(i) + '</dd></div>' +
      '<div class="fact"><dt>树 / 作物</dt><dd>' + esc(i.tree) + '</dd></div>' +
      '<div class="fact"><dt>生物</dt><dd>普通 ' + esc(i.bio) + ' · 丰富 ' + esc(i.rich) + '</dd></div>' +
      '<div class="fact"><dt>花种</dt><dd>' + esc(i.seeds) +
      '<span class="seed-badge">' + seedBadge(i) + '</span></dd></div>' +
      '</dl>' +
      (i.note ? '<p class="island-note">' + esc(i.note) + '</p>' : '') +
      '</article>'
    );
  }

  function renderCards() {
    els.grid.innerHTML = ISLANDS.map(cardHTML).join('');
  }

  /* ---------- 筛选 ---------- */
  function renderRegionFilter() {
    const items = [{ key: 'all', label: '全部' }].concat(
      Object.keys(D.regions).map(k => ({ key: k, label: D.regions[k].name }))
    );
    els.regionFilter.innerHTML = items.map(it =>
      '<button class="chip-btn' + (filter.region === it.key ? ' on' : '') +
      '" data-region="' + it.key + '">' + esc(it.label) + '</button>'
    ).join('');
  }

  function renderTypeFilter() {
    const types = [];
    ISLANDS.forEach(i => { if (types.indexOf(i.type) < 0) types.push(i.type); });
    els.typeFilter.innerHTML = '<option value="all">全部类型</option>' +
      types.map(t => '<option value="' + esc(t) + '">' + esc(t) + '</option>').join('');
  }

  function applyFilters() {
    let shown = 0;
    const q = filter.q;
    ISLANDS.forEach(i => {
      const el = els.grid.querySelector('[data-id="' + i.id + '"]');
      if (!el) return;
      let ok = true;
      if (filter.region !== 'all' && i.region !== filter.region) ok = false;
      if (filter.type !== 'all' && i.type !== filter.type) ok = false;
      if (q && el.getAttribute('data-search').indexOf(q) < 0) ok = false;
      if (filter.onlyOpen && opened[i.id]) ok = false;
      el.hidden = !ok;
      if (ok) shown++;
    });
    els.filterCount.textContent = '显示 ' + shown + ' / ' + TOTAL + ' 座';
    els.noResult.hidden = shown !== 0;
  }

  function updateStats() {
    const ids = Object.keys(opened).filter(k => opened[k]);
    const cardCount = ids.filter(id => {
      const i = ISLANDS.find(x => x.id === id);
      return i && i.card;
    }).length;
    const n = ids.length;
    els.statOpen.textContent = n;
    els.statCard.textContent = cardCount;
    els.statLeft.textContent = TOTAL - n;
    els.bar.style.width = (n / TOTAL * 100).toFixed(1) + '%';
  }

  function paintCard(id, isOpen) {
    const el = els.grid.querySelector('[data-id="' + id + '"]');
    if (!el) return;
    el.classList.toggle('done', !!isOpen);
    const st = el.querySelector('.open-state');
    if (st) st.textContent = isOpen ? '已开' : '未开';
    const cb = el.querySelector('input[type=checkbox]');
    if (cb) cb.checked = !!isOpen;
  }

  function applyOpened() {
    ILandIds().forEach(id => paintCard(id, !!opened[id]));
    updateStats();
  }

  function ILandIds() { return ISLANDS.map(i => i.id); }

  /* ---------- 地图 ---------- */
  let mapKey = 'hx';

  function renderMapTabs() {
    els.mapTabs.innerHTML = Object.keys(D.regions).map(k =>
      '<button class="map-tab' + (k === mapKey ? ' on' : '') + '" data-map="' + k + '">' +
      esc(D.regions[k].name) + '</button>'
    ).join('');
  }

  function paintMap() {
    const r = D.regions[mapKey];
    els.mapImg.src = r.map;
    els.mapImg.alt = r.name + ' 星海地图';
    els.mapCap.textContent = r.name + ' · 12 座星屿 · 每区 14 颗旅行漂流星' +
      (mapKey === 'mx' ? '（12 号雪栈有 3 颗）' : '（12 号有 3 颗）');
    els.mapTabs.querySelectorAll('.map-tab').forEach(b =>
      b.classList.toggle('on', b.dataset.map === mapKey));
  }

  function renderRegionCards() {
    els.regionInfo.innerHTML = Object.keys(D.regions).map(k => {
      const r = D.regions[k];
      const list = ISLANDS.filter(i => i.region === k);
      const cards = list.filter(i => i.card).length;
      return '<div class="region-card">' +
        '<h3>' + esc(r.name) + '</h3>' +
        '<div><b>树</b>：' + esc(r.trees) + '</div>' +
        '<div><b>果实 / 作物</b>：' + esc(r.fruits) + '</div>' +
        '<div><b>惊喜箱套组</b>：' + esc(r.set) + '</div>' +
        '<div><b>星屿</b>：' + list.length + ' 座 · <b>创想卡</b>：' + cards + ' 张 · <b>漂流星</b>：' + TOTAL_DRIFT + ' 颗</div>' +
        '</div>';
    }).join('');
  }

  /* ---------- 路线 / 专属生物 / FAQ ---------- */
  function renderRoutes() {
    els.routeList.innerHTML = D.routes.map(r => {
      const region = D.regions[r.region] || {};
      return '<div class="route-card">' +
        '<h3>' + esc(r.title) + '</h3>' +
        '<ul>' + r.lines.map(l => '<li>' + esc(l) + '</li>').join('') + '</ul>' +
        '</div>';
    }).join('');
  }

  function renderExclusives() {
    const rows = D.exclusives.map(e => {
      const region = D.regions[e.region] || {};
      return '<tr>' +
        '<td><span class="region-tag">' + esc(region.name || '') + '</span></td>' +
        '<td>' + esc(e.category) + '</td>' +
        '<td>' + esc(e.name) + '</td>' +
        '<td>' + esc(e.where) + (e.note ? '<span class="ex-note">' + esc(e.note) + '</span>' : '') + '</td>' +
        '</tr>';
    }).join('');
    els.exclusiveTable.innerHTML =
      '<thead><tr><th>区域</th><th>类别</th><th>生物</th><th>出现星屿</th></tr></thead>' +
      '<tbody>' + rows + '</tbody>';
  }

  function renderFaq() {
    els.faqList.innerHTML = D.faq.map((f, i) =>
      '<details class="faq-item"' + (i === 0 ? ' open' : '') + '>' +
      '<summary>' + esc(f.q) + '</summary>' +
      '<p>' + esc(f.a) + '</p>' +
      '</details>'
    ).join('');
  }

  /* ---------- 保存 ---------- */
  function persist(showTime) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, opened: opened, savedAt: Date.now() }));
      if (showTime !== false) {
        const d = new Date();
        els.saveState.textContent = '已保存 ' + d.toLocaleTimeString('zh-CN', { hour12: false });
        els.saveState.classList.add('on');
      }
    } catch (e) {
      els.saveState.textContent = '浏览器不允许本地存储，请用「导出存档」备份';
      els.saveState.classList.remove('on');
    }
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => persist(true), 200);
  }

  function normalizeOpen(src) {
    const out = {};
    if (!src) return out;
    const valid = new Set(ILandIds());
    if (Array.isArray(src)) {
      src.forEach(id => { if (valid.has(id)) out[id] = true; });
      return out;
    }
    if (typeof src === 'object') {
      Object.keys(src).forEach(id => {
        if (valid.has(id) && src[id]) out[id] = true;
      });
    }
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const obj = JSON.parse(raw);
      Object.keys(opened).forEach(k => delete opened[k]);
      Object.assign(opened, normalizeOpen(obj.opened || obj.checks || obj));
      els.saveState.textContent = '已读取上次进度';
      els.saveState.classList.add('on');
    } catch (e) {
      els.saveState.textContent = '浏览器不允许本地存储，请用「导出存档」备份';
    }
  }

  /* ---------- 交互 ---------- */
  els.grid.addEventListener('change', e => {
    const cb = e.target.closest('input[type=checkbox]');
    if (!cb) return;
    const id = cb.dataset.id;
    if (cb.checked) opened[id] = true; else delete opened[id];
    paintCard(id, cb.checked);
    updateStats();
    if (filter.onlyOpen && cb.checked) applyFilters();
    scheduleSave();
  });

  els.regionFilter.addEventListener('click', e => {
    const b = e.target.closest('.chip-btn');
    if (!b) return;
    filter.region = b.dataset.region;
    els.regionFilter.querySelectorAll('.chip-btn').forEach(x =>
      x.classList.toggle('on', x === b));
    applyFilters();
  });

  els.typeFilter.addEventListener('change', () => {
    filter.type = els.typeFilter.value;
    applyFilters();
  });

  els.search.addEventListener('input', () => {
    filter.q = els.search.value.trim().toLowerCase();
    applyFilters();
  });

  els.onlyOpen.addEventListener('change', () => {
    filter.onlyOpen = els.onlyOpen.checked;
    applyFilters();
  });

  document.getElementById('tabs').addEventListener('click', e => {
    const b = e.target.closest('.tab');
    if (!b) return;
    const key = b.dataset.tab;
    document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === b));
    ['islands', 'maps', 'routes', 'faq'].forEach(k => {
      const panel = document.getElementById('panel-' + k);
      if (panel) panel.hidden = k !== key;
    });
  });

  els.mapTabs.addEventListener('click', e => {
    const b = e.target.closest('.map-tab');
    if (!b) return;
    mapKey = b.dataset.map;
    paintMap();
  });

  /* ---------- 导入导出 ---------- */
  const toastTimer = { id: 0 };
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer.id);
    toastTimer.id = setTimeout(() => { els.toast.hidden = true; }, 2200);
  }

  function stamp(d) {
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }

  document.getElementById('btn-export').addEventListener('click', () => {
    const payload = {
      app: 'xbgd-starsea-guide',
      version: 1,
      exportedAt: new Date().toISOString(),
      opened: opened
    };
    const blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '星海旅行_一次性宝箱_' + stamp(new Date()) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    persist(false);
    toast('存档已导出');
  });

  const fileInput = document.getElementById('file-import');
  document.getElementById('btn-import').addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', () => {
    const f = fileInput.files && fileInput.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result));
        const src = obj && obj.opened ? obj.opened : (obj && obj.checks ? obj.checks : obj);
        const next = normalizeOpen(src);
        if (!confirm('导入会覆盖当前的宝箱进度（已开 ' + Object.keys(opened).length +
          ' 个 → ' + Object.keys(next).length + ' 个）。确定吗？')) return;
        Object.keys(opened).forEach(k => delete opened[k]);
        Object.assign(opened, next);
        applyOpened();
        applyFilters();
        persist(true);
        toast('存档已导入');
      } catch (err) {
        alert('导入失败：' + err.message);
      } finally {
        fileInput.value = '';
      }
    };
    reader.onerror = () => {
      alert('读取文件失败');
      fileInput.value = '';
    };
    reader.readAsText(f, 'utf-8');
  });

  document.getElementById('btn-reset').addEventListener('click', () => {
    if (!Object.keys(opened).length) return toast('现在本来就是空的');
    if (!confirm('清空所有宝箱勾选？这一步不能撤销，建议先「导出存档」。')) return;
    Object.keys(opened).forEach(k => delete opened[k]);
    applyOpened();
    applyFilters();
    persist(true);
    toast('已清空');
  });

  window.addEventListener('storage', e => {
    if (e.key !== STORE_KEY || !e.newValue) return;
    try {
      const obj = JSON.parse(e.newValue);
      Object.keys(opened).forEach(k => delete opened[k]);
      Object.assign(opened, normalizeOpen(obj.opened || obj.checks || obj));
      applyOpened();
      applyFilters();
      toast('已同步另一个标签页的改动');
    } catch (err) { /* 忽略 */ }
  });

  /* ---------- 启动 ---------- */
  renderRegionFilter();
  renderTypeFilter();
  renderCards();
  renderMapTabs();
  renderRegionCards();
  renderRoutes();
  renderExclusives();
  renderFaq();
  paintMap();
  load();
  applyOpened();
  applyFilters();

  if (!Object.keys(opened).length) {
    els.saveState.textContent = '勾选后会自动保存在本机';
  }
})();
