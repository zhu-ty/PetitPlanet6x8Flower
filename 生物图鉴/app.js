(function () {
  'use strict';

  const D = window.CREATURE_DATA;
  if (!D) {
    alert('data.js 没加载成功，请确认文件和 index.html 在同一个文件夹。');
    return;
  }

  const STORE_KEY = 'xbgd-creature-found-v1';
  const CATS = D.meta.categoryOrder || ['水生生物', '陆生生物', '海岸生物'];
  const CAT_SHORT = D.meta.categoryShort || { 水生生物: '鱼', 陆生生物: '虫', 海岸生物: '赶海' };
  const ALL = D.creatures || [];
  const BY_NAME = new Map(ALL.map(c => [c.name, c]));
  const GROUPS = D.groups || [];
  const GROUPS_BY_CAT = {};
  CATS.forEach(cat => { GROUPS_BY_CAT[cat] = GROUPS.filter(g => g.category === cat); });
  const GROUP_TAGS = D.groupTags || {};
  const SPRING_GROUPS = new Set(D.meta.springGroups || ['春水鱼游', '滩岸铺春', '虫鸣春晓']);

  const state = {
    tab: 'codex',
    found: new Set(),
    codex: {
      cat: CATS[0],
      status: 'all',
      q: '',
      collapsed: {}
    },
    wiki: {
      q: '',
      cat: 'all',
      rarity: 'all',
      status: 'all',
      // 下面 10 个都是多选：空 Set = 不限
      type: new Set(),
      subtype: new Set(),
      group: new Set(),
      habitat: new Set(),
      season: new Set(),
      time: new Set(),
      weather: new Set(),
      region: new Set(),
      size: new Set(),
      avail: new Set(),
      sort: 'order'
    },
    modal: null
  };

  const $ = (s, root) => (root || document).querySelector(s);
  const $$ = (s, root) => Array.from((root || document).querySelectorAll(s));

  const els = {
    tabs: $('#tabs'),
    panels: {
      codex: $('#panel-codex'),
      wiki: $('#panel-wiki'),
      about: $('#panel-about')
    },
    barFill: $('#bar-fill'),
    statFound: $('#stat-found'),
    statTotal: $('#stat-total'),
    statLeft: $('#stat-left'),
    statWater: $('#stat-water'),
    statLand: $('#stat-land'),
    statCoast: $('#stat-coast'),
    totalWater: $('#total-water'),
    totalLand: $('#total-land'),
    totalCoast: $('#total-coast'),
    saveState: $('#save-state'),
    codexCats: $('#codex-cats'),
    codexQ: $('#codex-q'),
    codexStatus: $('#codex-status'),
    codexCount: $('#codex-count'),
    codexBody: $('#codex-body'),
    codexEmpty: $('#codex-empty'),
    wikiQ: $('#wiki-q'),
    wikiCats: $('#wiki-cats'),
    wikiRarity: $('#wiki-rarity'),
    wikiStatus: $('#wiki-status'),
    wikiGrid: $('#wiki-grid'),
    wikiEmpty: $('#wiki-empty'),
    wikiCount: $('#wiki-count'),
    aboutWrap: $('#about-wrap'),
    modal: $('#modal'),
    modalDialog: $('#modal-dialog'),
    toast: $('#toast'),
    fileImport: $('#file-import')
  };

  /* ---------- 工具函数 ---------- */
  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const pad2 = n => String(n).padStart(2, '0');

  function stars(c) {
    return '✦'.repeat(c.rarityStars || 1);
  }

  function rarityPill(c) {
    return '<span class="rar-pill r' + c.rarity + '" title="稀有度：' + esc(c.rarityName) + '">' +
      esc(c.rarityName) + ' <span class="rar-stars">' + stars(c) + '</span></span>';
  }

  function kindPath(c) {
    if (c.category === c.type) return c.category + ' · ' + c.subtype;
    return c.category + ' · ' + c.type + ' · ' + c.subtype;
  }

  function regionShort(r) {
    const map = {
      '禾夏H83区星屿特产': '禾夏H83星屿',
      '塔法T31区星屿特产': '塔法T31星屿',
      '沐雪季·禾夏H84区星屿特产': '沐雪H84星屿'
    };
    return map[r] || r;
  }

  function regionFull(r) {
    const map = {
      '禾夏H83区星屿特产': '禾夏 H83 区星屿特产',
      '塔法T31区星屿特产': '塔法 T31 区星屿特产',
      '沐雪季·禾夏H84区星屿特产': '沐雪季 · 禾夏 H84 区星屿特产'
    };
    return map[r] || r;
  }

  function conditionTags(c) {
    return [
      '<span class="tag season">' + esc(c.season) + '</span>',
      '<span class="tag time">' + esc(c.time) + '</span>',
      '<span class="tag weather">' + esc(c.weather) + '</span>',
      '<span class="tag region">' + esc(regionShort(c.region)) + '</span>',
      '<span class="tag habitat">' + esc(c.habitat) + '</span>'
    ].join('');
  }

  function limitedTag(c) {
    return c.limited ? '<span class="limited-tag" title="沐雪季限定（2026-12-11 ~ 2027-02-22）">⛄ 沐雪季</span>' : '';
  }

  function isSpring(c) {
    return c.availability === 'spring' || SPRING_GROUPS.has(c.group);
  }

  function springTag(c) {
    return isSpring(c)
      ? '<span class="spring-tag" title="春季系列生物（春水鱼游 / 滩岸铺春 / 虫鸣春晓），当前冬季版本暂未开放捕捉">🌸 春季未开放</span>'
      : '';
  }

  function searchBlob(c) {
    return [
      c.name, c.scientificName, c.desc, c.science, c.firstCatch,
      c.group, c.region, c.region && regionFull(c.region), c.islandsRaw,
      c.availabilityLabel, c.wikiHidden ? '隐藏页' : '',
      c.type, c.subtype, c.category, c.obtain, c.habitat, c.season, c.time, c.weather,
      c.uses && c.uses.craft ? c.uses.craft.join(' ') : '',
      c.uses && c.uses.cook ? c.uses.cook.join(' ') : '',
      (c.relatedItems || []).join(' '), (c.relatedFriends || []).join(' '),
      '#' + c.no, String(c.no)
    ].join(' ').toLowerCase();
  }
  ALL.forEach(c => { c._blob = searchBlob(c); });

  function totalByCat(cat) {
    return ALL.filter(c => c.category === cat).length;
  }

  function foundByCat(cat) {
    return ALL.filter(c => c.category === cat && state.found.has(c.name)).length;
  }

  function currentGroupTags(g) {
    let tags = (g.tags || []).slice();
    if (!tags.length && /沐雪/.test(g.name)) tags = ['沐雪季限定'];
    return tags;
  }

  /* ---------- 存档 ---------- */
  function loadFound() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const v = JSON.parse(raw);
      const src = (v && (v.found || v.opened || v.checks)) || {};
      const names = Array.isArray(src) ? src : Object.keys(src).filter(k => src[k]);
      names.forEach(n => { if (BY_NAME.has(n)) state.found.add(n); });
    } catch (e) { /* ignore */ }
  }

  function storageAvailable() {
    try {
      const k = '__xbgd_test__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) { return false; }
  }

  let saveFlashTimer = null;
  function saveFound(flash) {
    try {
      const foundObj = {};
      Array.from(state.found).sort().forEach(n => { foundObj[n] = true; });
      localStorage.setItem(STORE_KEY, JSON.stringify({
        v: 1,
        found: foundObj,
        savedAt: new Date().toISOString()
      }));
      if (flash) {
        els.saveState.textContent = '已自动保存在本机浏览器';
        els.saveState.classList.add('on');
        clearTimeout(saveFlashTimer);
        saveFlashTimer = setTimeout(() => { els.saveState.classList.remove('on'); }, 1500);
      }
    } catch (e) {
      els.saveState.textContent = '当前浏览器无法保存进度（localStorage 不可用）';
    }
  }

  function toggleFound(name) {
    const scrollY = window.scrollY;
    if (state.found.has(name)) state.found.delete(name); else state.found.add(name);
    saveFound(true);
    updateStatus();
    renderActivePanel();
    if (state.modal) renderModal();
    window.scrollTo(0, scrollY);
  }

  // 分组「全选」：本组当前显示的都被收集了就全部取消，否则全部标记
  function toggleGroupFound(sec) {
    const names = $$('.js-tile', sec).map(t => t.dataset.name);
    if (!names.length) return;
    const scrollY = window.scrollY;
    const allDone = names.every(n => state.found.has(n));
    names.forEach(n => {
      if (allDone) state.found.delete(n); else state.found.add(n);
    });
    saveFound(true);
    updateStatus();
    renderActivePanel();
    window.scrollTo(0, scrollY);
    showToast(allDone
      ? '已取消 ' + names.length + ' 只的收集标记'
      : '已标记 ' + names.length + ' 只为已收集，点单个格子可取消');
  }

  function updateStatus() {
    const total = ALL.length;
    const done = state.found.size;
    const left = total - done;
    els.statFound.textContent = done;
    els.statTotal.textContent = total;
    els.statLeft.textContent = left;
    els.barFill.style.width = (total ? (done * 100 / total) : 0).toFixed(2) + '%';
    const map = [
      ['水生生物', els.statWater, els.totalWater],
      ['陆生生物', els.statLand, els.totalLand],
      ['海岸生物', els.statCoast, els.totalCoast]
    ];
    map.forEach(([cat, doneEl, totalEl]) => {
      doneEl.textContent = foundByCat(cat);
      totalEl.textContent = totalByCat(cat);
    });
  }

  /* ---------- 游戏图鉴 ---------- */
  function matchCodex(c) {
    if (state.codex.status === 'todo' && state.found.has(c.name)) return false;
    if (state.codex.status === 'done' && !state.found.has(c.name)) return false;
    const q = state.codex.q.trim().toLowerCase();
    if (q) {
      const words = q.split(/\s+/).filter(Boolean);
      const blob = c._blob;
      if (!words.every(w => blob.includes(w))) return false;
    }
    return true;
  }

  function renderCodexCats() {
    const html = CATS.map(cat => {
      const total = totalByCat(cat);
      const done = foundByCat(cat);
      return '<button class="codex-cat' + (state.codex.cat === cat ? ' on' : '') + '" data-cat="' + esc(cat) + '">' +
        esc(cat) + ' <b>' + done + '/' + total + '</b><em>' + esc(CAT_SHORT[cat] || '') + '</em></button>';
    }).join('');
    els.codexCats.innerHTML = html;
  }

  function tileHTML(c) {
    const found = state.found.has(c.name);
    const plateCls = 'plate r' + c.rarity;
    return (
      '<div class="tile js-tile r' + c.rarity + (found ? ' is-found' : '') + '" data-name="' + esc(c.name) + '" tabindex="0" role="button" aria-label="' + esc(c.name) + '">' +
      '<div class="' + plateCls + '">' +
      '<img src="' + esc(c.icon) + '" alt="" loading="lazy" decoding="async" draggable="false">' +
      '<span class="tile-no">#' + c.no + '</span>' +
      '<span class="tile-stars">' + stars(c) + '</span>' +
      (isSpring(c) ? '<span class="tile-flag" title="春季未开放（活跃季节：' + esc(c.season) + '）">春季</span>' : '') +
      '<button class="tile-check js-tile-check' + (found ? ' on' : '') + '" type="button" aria-label="' + (found ? '取消已收集' : '标记为已收集') + '" aria-pressed="' + (found ? 'true' : 'false') + '">✓</button>' +
      '</div>' +
      '<div class="tile-name" title="' + esc(c.name) + '">' + esc(c.name) + '</div>' +
      '</div>'
    );
  }

  function renderCodex() {
    renderCodexCats();
    const cat = state.codex.cat;
    const base = ALL.filter(c => c.category === cat);
    const groups = GROUPS_BY_CAT[cat] || [];
    let matched = 0;
    const sections = [];
    groups.forEach(g => {
      const allInGroup = base.filter(c => c.group === g.name);
      const items = allInGroup.filter(matchCodex);
      if (!items.length) return;
      matched += items.length;
      const done = allInGroup.filter(c => state.found.has(c.name)).length;
      const total = allInGroup.length;
      const folded = !!state.codex.collapsed[g.name];
      const tags = currentGroupTags(g).map(t => {
        const cls = /沐雪|雪/.test(t) ? ' snow' : (/春/.test(t) ? ' spring' : '');
        return '<span class="group-tag' + cls + '">' + esc(t) + '</span>';
      }).join('');
      const pct = total ? Math.round(done * 100 / total) : 0;
      const shownDone = items.every(c => state.found.has(c.name));
      sections.push(
        '<section class="group-sec' + (folded ? ' fold' : '') + '" data-group="' + esc(g.name) + '">' +
        '<div class="group-head" role="button" tabindex="0" aria-expanded="' + (!folded) + '">' +
        '<span class="group-dot"></span>' +
        '<h2>' + esc(g.name) + '<small>' + total + ' 种</small></h2>' +
        '<span class="group-tags">' + tags + '</span>' +
        '<button class="group-all js-group-all' + (shownDone ? ' on' : '') + '" type="button" title="' +
        (shownDone
          ? '取消本组当前显示的 ' + items.length + ' 只'
          : '把本组当前显示的 ' + items.length + ' 只全部标记为已收集') +
        '">' + (shownDone ? '取消全选' : '全选') + '</button>' +
        '<span class="group-progress">已收集 <b>' + done + '</b> / ' + total +
        '<span class="mini-bar"><i style="width:' + pct + '%"></i></span>' +
        '<span class="group-caret">▾</span></span>' +
        '</div>' +
        '<div class="group-grid-wrap"><div class="tile-grid">' +
        items.map(tileHTML).join('') +
        '</div></div>' +
        '</section>'
      );
    });
    els.codexBody.innerHTML = sections.join('');
    els.codexCount.textContent = '显示 ' + matched + ' / ' + base.length + ' 种';
    els.codexEmpty.hidden = matched > 0;
    if (!matched) {
      els.codexEmpty.textContent = base.length === 0 ? '该分类暂无生物数据。' : '没有符合条件的生物。';
    }
    // 同步状态按钮
    $$('button', els.codexStatus).forEach(b => b.classList.toggle('on', b.dataset.status === state.codex.status));
  }

  /* ---------- 全生物速查 ---------- */
  /* 多选下拉：空集合 = 不限；同一筛选里多值取「或」，不同筛选之间取「且」 */
  const MSEL = {};

  function countVal(key, v) {
    let n = 0;
    ALL.forEach(c => {
      const val = Array.isArray(c[key]) ? c[key].join('、') : c[key];
      if (val === v) n++;
    });
    return n;
  }

  function closeAllMulti() {
    Object.keys(MSEL).forEach(k => {
      const m = MSEL[k];
      m.pop.hidden = true;
      m.btn.setAttribute('aria-expanded', 'false');
    });
  }

  function placePop(m) {
    m.pop.classList.remove('align-right');
    const r = m.btn.getBoundingClientRect();
    const w = m.pop.offsetWidth || 210;
    if (r.left + w > window.innerWidth - 10) m.pop.classList.add('align-right');
  }

  function initMulti(id, key, values, labelFn) {
    const root = $(id);
    if (!root) return;
    const cap = root.dataset.label || '';
    const opts = values.map(v => ({ v: v, text: labelFn ? labelFn(v) : v, n: countVal(key, v) }));
    root.classList.add('msel');
    root.innerHTML =
      '<button class="msel-btn" type="button" aria-haspopup="true" aria-expanded="false">' +
        '<span class="msel-cap">' + esc(cap) + '</span>' +
        '<span class="msel-val">全部</span>' +
        '<i class="msel-caret" aria-hidden="true">▾</i>' +
      '</button>' +
      '<div class="msel-pop" hidden>' +
        '<div class="msel-tools">' +
          '<button type="button" data-act="all">全选</button>' +
          '<button type="button" data-act="clear">清空</button>' +
          '<span class="msel-tip">可多选</span>' +
        '</div>' +
        opts.map(o => '<label class="msel-opt" title="' + esc(o.text) + '（' + o.n + '）">' +
          '<input type="checkbox" value="' + esc(o.v) + '">' +
          '<span>' + esc(o.text) + '</span><em>' + o.n + '</em></label>').join('') +
      '</div>';

    const btn = $('.msel-btn', root);
    const pop = $('.msel-pop', root);
    const m = { key: key, root: root, btn: btn, pop: pop, opts: opts };
    MSEL[key] = m;

    btn.addEventListener('click', e => {
      e.stopPropagation();
      const open = pop.hidden;
      closeAllMulti();
      if (!open) return;
      pop.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      placePop(m);
    });

    pop.addEventListener('click', e => {
      e.stopPropagation();
      const act = e.target.closest('button[data-act]');
      if (!act) return;
      const set = state.wiki[key];
      if (act.dataset.act === 'all') opts.forEach(o => set.add(o.v));
      else set.clear();
      syncMulti(key);
      renderWikiGrid();
    });

    pop.addEventListener('change', e => {
      const inp = e.target.closest('input[type="checkbox"]');
      if (!inp) return;
      const set = state.wiki[key];
      if (inp.checked) set.add(inp.value); else set.delete(inp.value);
      syncMulti(key);
      renderWikiGrid();
    });
  }

  function syncMulti(key) {
    const m = MSEL[key];
    if (!m) return;
    const set = state.wiki[key];
    $$('input[type="checkbox"]', m.pop).forEach(inp => { inp.checked = set.has(inp.value); });
    m.root.classList.toggle('has-val', set.size > 0);
    const valEl = $('.msel-val', m.btn);
    if (!set.size) {
      valEl.textContent = '全部';
      m.btn.removeAttribute('title');
      return;
    }
    const chosen = m.opts.filter(o => set.has(o.v));
    valEl.textContent = chosen.length === 1 ? chosen[0].text : chosen[0].text + ' +' + (chosen.length - 1);
    m.btn.title = chosen.map(o => o.text).join('、');
  }

  function syncAllMulti() { Object.keys(MSEL).forEach(syncMulti); }

  function uniqueVals(key) {
    const seen = new Set();
    const out = [];
    ALL.forEach(c => {
      let v = c[key];
      if (Array.isArray(v)) v = v.join('、');
      if (v && !seen.has(v)) { seen.add(v); out.push(v); }
    });
    return out;
  }

  function orderBy(values, order) {
    const map = new Map(order.map((v, i) => [v, i]));
    return values.slice().sort((a, b) => {
      const ia = map.has(a) ? map.get(a) : 999;
      const ib = map.has(b) ? map.get(b) : 999;
      return ia - ib || String(a).localeCompare(String(b), 'zh-CN');
    });
  }

  function initWikiControls() {
    // 类别 chips
    els.wikiCats.innerHTML = '<button class="chip-btn on" data-cat="all">全部类别</button>' +
      CATS.map(cat => '<button class="chip-btn" data-cat="' + esc(cat) + '">' + esc(cat) +
        ' <em>' + totalByCat(cat) + '</em></button>').join('');
    // 稀有度 chips
    const rarOrder = [1, 4, 5];
    els.wikiRarity.innerHTML = '<button class="chip-btn on" data-rarity="all">全部稀有度</button>' +
      rarOrder.map(r => {
        const name = D.meta.rarityName[r] || '';
        return '<button class="chip-btn r' + r + '" data-rarity="' + r + '">' + esc(name) + '</button>';
      }).join('');

    initMulti('#w-type', 'type', uniqueVals('type'));
    initMulti('#w-subtype', 'subtype', uniqueVals('subtype'));
    const groupNames = GROUPS.map(g => g.name);
    initMulti('#w-group', 'group', groupNames, v => {
      const g = GROUPS.find(x => x.name === v);
      const cat = g ? g.category.replace('生物', '') : '';
      return (cat ? cat + ' · ' : '') + v;
    });
    initMulti('#w-habitat', 'habitat', uniqueVals('habitat'));
    initMulti('#w-season', 'season', orderBy(uniqueVals('season'), ['全年', '春季', '春季、夏季', '夏季', '秋季', '冬季', '冬季、春季']));
    initMulti('#w-time', 'time', orderBy(uniqueVals('time'), ['全天', '白天', '夜晚']));
    initMulti('#w-weather', 'weather', orderBy(uniqueVals('weather'), ['任意天气', '雨天', '雪天']));
    initMulti('#w-region', 'region', orderBy(uniqueVals('region'), [
      '全地区', '禾夏', '塔法', '禾夏H83区星屿特产', '塔法T31区星屿特产', '沐雪季·禾夏H84区星屿特产'
    ]), regionFull);
    initMulti('#w-size', 'size', orderBy(uniqueVals('size'), ['小', '中', '大', '巨型']));
    initMulti('#w-avail', 'avail', ['open', 'spring'], v => (v === 'open' ? '已开放' : '🌸 春季未开放'));

    $$('button', els.wikiStatus).forEach(b => {
      b.addEventListener('click', () => {
        state.wiki.status = b.dataset.status;
        syncWikiChips();
        renderWikiGrid();
      });
    });
    els.wikiCats.addEventListener('click', e => {
      const b = e.target.closest('button[data-cat]');
      if (!b) return;
      state.wiki.cat = b.dataset.cat;
      syncWikiChips();
      renderWikiGrid();
    });
    els.wikiRarity.addEventListener('click', e => {
      const b = e.target.closest('button[data-rarity]');
      if (!b) return;
      state.wiki.rarity = b.dataset.rarity;
      syncWikiChips();
      renderWikiGrid();
    });
    els.wikiQ.addEventListener('input', () => {
      state.wiki.q = els.wikiQ.value;
      renderWikiGrid();
    });

    const sortEl = $('#w-sort');
    if (sortEl) {
      sortEl.addEventListener('change', () => {
        state.wiki.sort = sortEl.value;
        renderWikiGrid();
      });
    }
    // 点空白处 / Esc 收起多选面板
    document.addEventListener('click', e => {
      if (!e.target.closest('.msel')) closeAllMulti();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeAllMulti();
    });
    syncAllMulti();
    const resetBtn = $('#wiki-reset');
    if (resetBtn) resetBtn.addEventListener('click', resetWikiFilters);
  }

  function syncWikiChips() {
    $$('button[data-cat]', els.wikiCats).forEach(b => b.classList.toggle('on', b.dataset.cat === state.wiki.cat));
    $$('button[data-rarity]', els.wikiRarity).forEach(b => b.classList.toggle('on', b.dataset.rarity === state.wiki.rarity));
    $$('button', els.wikiStatus).forEach(b => b.classList.toggle('on', b.dataset.status === state.wiki.status));
  }

  function resetWikiFilters() {
    state.wiki = {
      q: '', cat: 'all', rarity: 'all', status: 'all', sort: 'order',
      type: new Set(), subtype: new Set(), group: new Set(), habitat: new Set(),
      season: new Set(), time: new Set(), weather: new Set(), region: new Set(),
      size: new Set(), avail: new Set()
    };
    els.wikiQ.value = '';
    const sortEl = $('#w-sort');
    if (sortEl) sortEl.value = 'order';
    syncAllMulti();
    syncWikiChips();
    renderWikiGrid();
  }

  function matchWiki(c) {
    const w = state.wiki;
    const inSet = (set, v) => set.size === 0 || set.has(v);
    if (w.cat !== 'all' && c.category !== w.cat) return false;
    if (w.rarity !== 'all' && String(c.rarity) !== w.rarity) return false;
    if (w.status === 'todo' && state.found.has(c.name)) return false;
    if (w.status === 'done' && !state.found.has(c.name)) return false;
    if (w.avail.size === 1) {
      if (w.avail.has('open') && isSpring(c)) return false;
      if (w.avail.has('spring') && !isSpring(c)) return false;
    }
    if (!inSet(w.type, c.type)) return false;
    if (!inSet(w.subtype, c.subtype)) return false;
    if (!inSet(w.group, c.group)) return false;
    if (!inSet(w.habitat, c.habitat)) return false;
    if (!inSet(w.season, c.season)) return false;
    if (!inSet(w.time, c.time)) return false;
    if (!inSet(w.weather, c.weather)) return false;
    if (!inSet(w.region, c.region)) return false;
    if (!inSet(w.size, c.size)) return false;
    const q = w.q.trim().toLowerCase();
    if (q) {
      const words = q.split(/\s+/).filter(Boolean);
      if (!words.every(word => c._blob.includes(word))) return false;
    }
    return true;
  }

  function sortWiki(rows) {
    const s = state.wiki.sort;
    const copy = rows.slice();
    if (s === 'rarity') {
      copy.sort((a, b) => (b.rarity - a.rarity) || (a.order - b.order));
    } else if (s === 'price') {
      copy.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0) || a.order - b.order);
    } else if (s === 'no') {
      copy.sort((a, b) => (a.no - b.no) || (a.order - b.order));
    } else if (s === 'name') {
      copy.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
    } else {
      copy.sort((a, b) => a.order - b.order);
    }
    return copy;
  }

  function cardHTML(c) {
    const found = state.found.has(c.name);
    const iconCls = 'card-icon plate r' + c.rarity;
    const facts = [];
    if (c.price) facts.push('售价 ' + esc(c.price));
    if (c.collectionPoints) facts.push('积分 +' + c.collectionPoints.total);
    if (c.length) facts.push((c.size ? esc(c.size) + ' · ' : '') + esc(c.length));
    if (c.scientificName) facts.push('<i>' + esc(c.scientificName) + '</i>');
    const islands = c.islands && c.islands.length
      ? '<div class="card-islands"><b>星屿：</b>' + esc(c.islands.join('、')) + '</div>' : '';
    return (
      '<article class="card js-card' + (found ? ' is-found' : '') + '" data-name="' + esc(c.name) + '" tabindex="0" role="button" aria-label="' + esc(c.name) + '">' +
      '<div class="card-top">' +
      '<div class="' + iconCls + '"><img src="' + esc(c.icon) + '" alt="" loading="lazy" decoding="async" draggable="false"></div>' +
      '<div class="card-head">' +
      '<div class="card-title-row"><h3 class="card-title">' + esc(c.name) + '</h3>' +
      rarityPill(c) + limitedTag(c) + springTag(c) + '</div>' +
      '<div class="card-sub">#' + c.no + ' · ' + esc(kindPath(c)) + ' · ' + esc(c.group) + '</div>' +
      '<div class="tags" style="margin-top:5px">' + conditionTags(c) + '</div>' +
      '</div>' +
      '<button class="card-mark js-toggle-found' + (found ? ' on' : '') + '" type="button">' + (found ? '✓ 已收集' : '标记已收集') + '</button>' +
      '</div>' +
      (c.desc ? '<p class="card-desc">' + esc(c.desc) + '</p>' : '') +
      '<div class="card-facts">' + facts.map(f => '<span>' + f + '</span>').join('') + '</div>' +
      islands +
      '</article>'
    );
  }

  function renderWikiGrid() {
    if (!els.wikiGrid) return;
    const rows = sortWiki(ALL.filter(matchWiki));
    els.wikiGrid.innerHTML = rows.map(cardHTML).join('');
    els.wikiCount.textContent = '显示 ' + rows.length + ' / ' + ALL.length + ' 种';
    els.wikiEmpty.hidden = rows.length > 0;
  }

  /* ---------- 详情弹窗 ---------- */
  function condItemHTML(label, value) {
    if (!value) return '';
    return '<div class="cond-item"><b>' + esc(label) + '</b><span>' + esc(value) + '</span></div>';
  }

  function unlockText(c) {
    if (!c.unlockHabitats || !c.unlockHabitats.length) return '';
    return c.unlockHabitats.map(u => {
      let s = '完成「' + u.habitat + '」布景';
      if (u.level) s += '（装饰等级 ' + u.level + ' 级）';
      if (u.prereq) s += '（需先完成「' + u.prereq + '」布景）';
      return s;
    }).join('；');
  }

  function renderModal() {
    if (!state.modal) {
      els.modal.hidden = true;
      els.modalDialog.innerHTML = '';
      return;
    }
    const c = BY_NAME.get(state.modal.name);
    if (!c) { state.modal = null; els.modal.hidden = true; return; }
    const found = state.found.has(c.name);
    const plateCls = 'plate r' + c.rarity;
    const closeBtn = '<button class="modal-close js-close-modal" type="button" aria-label="关闭">×</button>';

    {
      const tiers = c.collectionPoints ? c.collectionPoints.tiers : [];
      const pointText = c.collectionPoints
        ? '合计 +' + c.collectionPoints.total + '（1★ +' + tiers[0] + ' / 2★ +' + tiers[1] + ' / 3★ +' + tiers[2] + '）'
        : '';
      const priceText = c.priceStars
        ? c.priceStars.split('/').map((p, i) => (i + 1) + '★ ' + p).join(' · ')
        : c.price;
      const conds = [
        condItemHTML('产地', regionFull(c.region)),
        condItemHTML('出没地', c.habitat),
        condItemHTML('出没时间', c.time),
        condItemHTML('活跃天气', c.weather),
        condItemHTML('活跃季节', c.season),
        condItemHTML('体型', c.size),
        condItemHTML('尺寸', c.length),
        condItemHTML('获得途径', c.obtain),
        condItemHTML('解锁条件', unlockText(c)),
        condItemHTML('吸引它的小栖地', (c.attractHabitats || []).join('、'))
      ].filter(Boolean).join('');

      const islandChips = c.islands && c.islands.length
        ? '<div class="modal-sec"><h3>星海旅行 · 星屿分布</h3><div class="stream-list">' +
          c.islands.map(i => '<span class="tag region">' + esc(i) + '</span>').join('') + '</div></div>'
        : '';

      const uses = [];
      if (c.uses && c.uses.craft && c.uses.craft.length) {
        uses.push('<div class="fact-item full"><b>制作材料</b><span>' +
          c.uses.craft.map(x => '<span class="tag">' + esc(x) + '</span>').join(' ') + '</span></div>');
      }
      if (c.uses && c.uses.cook && c.uses.cook.length) {
        uses.push('<div class="fact-item full"><b>食材（菜肴）</b><span>' +
          c.uses.cook.map(x => '<span class="tag">' + esc(x) + '</span>').join(' ') + '</span></div>');
      }
      const usesSec = uses.length
        ? '<div class="modal-sec"><h3>用途</h3><div class="fact-grid">' + uses.join('') + '</div></div>'
        : '';

      const related = [];
      if (c.relatedItems && c.relatedItems.length) {
        related.push('<div class="fact-item full"><b>相关物品</b><span>' +
          c.relatedItems.map(x => '<span class="tag">' + esc(x) + '</span>').join(' ') + '</span></div>');
      }
      if (c.relatedFriends && c.relatedFriends.length) {
        related.push('<div class="fact-item full"><b>相关友邻</b><span>' +
          c.relatedFriends.map(x => '<span class="tag region">' + esc(x) + '</span>').join(' ') + '</span></div>');
      }
      const relatedSec = related.length
        ? '<div class="modal-sec"><h3>相关</h3><div class="fact-grid">' + related.join('') + '</div></div>'
        : '';

      const group = GROUPS.find(g => g.name === c.group);
      const groupTags = group ? currentGroupTags(group).map(t => '<span class="tag' + (/雪/.test(t) ? ' snow' : '') + '">' + esc(t) + '</span>').join('') : '';
      const descText = c.desc ? esc(c.desc) : '';

      els.modalDialog.innerHTML =
        '<div class="modal-head">' +
        '<div class="' + plateCls + ' modal-icon"><img src="' + esc(c.icon) + '" alt=""></div>' +
        '<div class="modal-headinfo">' +
        '<div class="modal-title-row"><h2 class="modal-title">' + esc(c.name) + '</h2>' +
        rarityPill(c) + limitedTag(c) + springTag(c) + '<span class="modal-no">#' + c.no + '</span></div>' +
        '<div class="modal-sub">' + esc(kindPath(c)) + ' · 图鉴分组：' + esc(c.group) +
        (groupTags ? ' <span class="group-tags">' + groupTags + '</span>' : '') + '</div>' +
        (descText ? '<p class="modal-desc">' + descText + '</p>' : '') +
        '<div class="modal-actions">' +
        '<button class="btn ' + (found ? 'primary' : '') + ' js-modal-toggle" type="button">' +
        (found ? '✓ 已收集（点击取消）' : '标记为已收集') + '</button>' +
        '</div>' +
        '</div>' + closeBtn +
        '</div>' +
        '<div class="modal-body">' +
        (c.cookingLimit ? '<div class="warn-box"><span>⚠</span><span>' + esc(c.cookingLimit) + '</span></div>' : '') +
        '<div class="modal-sec"><h3>生成条件</h3><div class="cond-grid">' + conds + '</div></div>' +
        islandChips +
        '<div class="modal-sec"><h3>资料</h3><div class="fact-grid">' +
        '<div class="fact-item"><b>售价</b><span>' + esc(priceText) + ' 碎钱</span></div>' +
        (pointText ? '<div class="fact-item"><b>收藏积分</b><span>' + esc(pointText) + '</span></div>' : '') +
        '<div class="fact-item"><b>万象展台</b><span>' + esc(c.venueFull) + '</span></div>' +
        (c.scientificName ? '<div class="fact-item"><b>学名</b><span><i>' + esc(c.scientificName) + '</i></span></div>' : '') +
        (c.size ? '<div class="fact-item"><b>体型</b><span>' + esc(c.size) + '</span></div>' : '') +
        '<div class="fact-item"><b>实装版本</b><span>' + esc(c.version) + '</span></div>' +
        '</div></div>' +
        usesSec + relatedSec +
        (c.science ? '<div class="modal-sec"><h3>万象科普</h3><p>' + esc(c.science) + '</p></div>' : '') +
        (c.firstCatch ? '<div class="modal-sec"><h3>首次捕获</h3><p>' + esc(c.firstCatch) + '</p></div>' : '') +
        '</div>' +
        '<div class="modal-foot">' +
        '<span>数据来自星布谷地 BWIKI' + (c.wikiHidden ? '（该条目来自暂时隐藏的春季页面）' : '') + ' · 页面更新 ' + esc((c.pageUpdated || '').slice(0, 10) || '—') + '</span>' +
        (c.url ? '<a href="' + esc(c.url) + '" target="_blank" rel="noopener">打开 BWIKI 资料页 ↗</a>' : '') +
        '</div>';
    }
    els.modal.hidden = false;
    els.modalDialog.scrollTop = 0;
  }

  function openModal(name) {
    const c = BY_NAME.get(name);
    if (!c) return;
    state.modal = { name: name };
    renderModal();
  }

  function closeModal() {
    state.modal = null;
    renderModal();
  }

  /* ---------- 说明 / 来源 ---------- */
  function renderAbout() {
    if (!els.aboutWrap) return;
    const m = D.meta;
    const stats = m.stats || {};
    const limitedCount = ALL.filter(c => c.limited).length;
    const springCount = ALL.filter(c => isSpring(c)).length;
    const openCount = ALL.length - springCount;
    const springHiddenCount = ALL.filter(c => c.wikiHidden).length;
    const subtypeCount = key => stats.bySubtype ? (stats.bySubtype[key] || 0) : 0;
    const groupRows = GROUPS.map(g => {
      const n = ALL.filter(c => c.group === g.name).length;
      const tags = currentGroupTags(g).map(t => '<span class="tag' + (/雪/.test(t) ? ' snow' : (/春/.test(t) ? ' spring' : '')) + '">' + esc(t) + '</span>').join(' ');
      return '<div class="gl-row"><b>' + esc(g.category) + ' · ' + esc(g.name) + '</b>' + tags + '<em>' + n + ' 种</em></div>';
    }).join('');
    const reserved = (m.reservedGroups || []).map(g =>
      esc(g.name) + '（' + esc((g.tags || []).join(' / ')) + '）').join('、');
    const typeStats = Object.keys(stats.byType || {}).map(k => esc(k) + ' ' + stats.byType[k]).join(' · ');
    const rarityStats = Object.keys(stats.byRarity || {}).map(k => esc(k) + ' ' + stats.byRarity[k]).join(' · ');
    const springGroupSummary = ['春水鱼游', '滩岸铺春', '虫鸣春晓'].map(g => {
      const n = ALL.filter(c => c.group === g).length;
      return esc(g) + ' ' + n;
    }).join(' / ');

    els.aboutWrap.innerHTML =
      '<div class="about-card"><h2>这是什么</h2>' +
      '<p>《星布谷地》公测 1.0「沐雪季」的<strong>全生物图鉴</strong>：把水生生物（河鱼 / 海鱼）、陆生生物（昆虫 / 鼠妇 / 蜗牛 / 守宫等）、海岸生物（赶海）共 ' + ALL.length + ' 种整理在一页，包含常规常驻、沐雪季限定与春季系列（' + springCount + ' 种，标 🌸 春季未开放）；支持按来源地、生成条件、稀有度、类型、分组筛选，并可记录收集进度。</p>' +
      '<div class="stat-grid">' +
      '<div class="stat-box"><b>' + ALL.length + '</b><span>生物总数</span></div>' +
      '<div class="stat-box"><b>' + (stats.byCategory ? stats.byCategory['水生生物'] : 0) + '</b><span>水生（鱼）</span></div>' +
      '<div class="stat-box"><b>' + (stats.byCategory ? stats.byCategory['陆生生物'] : 0) + '</b><span>陆生（虫等）</span></div>' +
      '<div class="stat-box"><b>' + (stats.byCategory ? stats.byCategory['海岸生物'] : 0) + '</b><span>海岸（赶海）</span></div>' +
      '<div class="stat-box"><b>' + limitedCount + '</b><span>沐雪季限定</span></div>' +
      '<div class="stat-box"><b>' + springCount + '</b><span>🌸 春季未开放</span></div>' +
      '<div class="stat-box"><b>' + GROUPS.length + '</b><span>图鉴分组</span></div>' +
      '</div>' +
      '<p class="modal-note">已开放 ' + openCount + ' 种 · 春季未开放 ' + springCount + ' 种（' + springGroupSummary + '）　｜　稀有度：' + rarityStats + '　｜　类型：' + typeStats + '</p>' +
      '</div>' +

      '<div class="about-card"><h2>游戏图鉴：分组与顺序</h2>' +
      '<p>「游戏图鉴」页签按<strong>万象收藏的套组顺序</strong>排列：先按套组顺序，再按组内图鉴编号升序（同号按名称稳定排序）。分组顺序与标签取自 BWIKI 图鉴页内置的 <code>GROUP_ORDER</code> / <code>CREATURE_TAGS</code>，和游戏内图鉴分组一致；比如水域类依次是「鱼荡四季 → 鱼荡四季·特产 → 海阔任鱼跃 → 冬鱼潜渊 → 春水鱼游 → 星屿之澹/之沧（禾夏、塔法）→ 沐雪季套组」。</p>' +
      '<p>你可以在「游戏图鉴」里按分类切换，一组一组往下勾；组头右侧显示该组已收集进度，顶部显示总进度。组内顺序对齐游戏内图鉴，方便按图鉴顺序找还差哪些。春季三组（春水鱼游 / 滩岸铺春 / 虫鸣春晓）同样计入总图鉴（当前共 ' + ALL.length + ' 种），组内生物以 🌸 标记「春季未开放」，可在「全生物速查」的开放状态下单独筛选。</p>' +
      '<div class="group-list-about">' + groupRows + '</div>' +
      (reserved ? '<p class="modal-note" style="margin-top:8px">BWIKI 分组表中已预留、但当前 ' + ALL.length + ' 种里还没有成员的套组：' + reserved + '。</p>' : '') +
      '<p class="modal-note">注意：BWIKI 的图鉴编号在沐雪季 / 星屿等新增条目里存在少量重复，页面按编号升序、同号按名称排；如果游戏内实际顺序与这里不同，以游戏内为准。</p>' +
      '</div>' +

      '<div class="about-card"><h2>属性怎么读</h2>' +
      '<ul>' +
      '<li><strong>分类</strong>：水生生物（河鱼 ' + subtypeCount('河鱼') + ' / 海鱼 ' + subtypeCount('海鱼') + '）、陆生生物（昆虫 ' + (stats.byType ? (stats.byType['昆虫'] || 0) : 0) + ' + 其他陆生）、海岸生物（甲壳 / 软体 / 棘皮 / 刺胞 / 被囊 / 环节动物等）。</li>' +
      '<li><strong>生成条件</strong>：活跃季节、出没时间、活跃天气三者需同时满足；产地决定星域 / 星屿（星海旅行 H83 / T31 / 沐雪季 H84）；出没地是具体位置（河流 / 山地湖泊 / 近海 / 潮汐带 / 空中 / 草地 / 树枝…）。</li>' +
      '<li><strong>获得途径</strong>：钓鱼（河域 / 海域）、赶海、捕虫；部分生物还有小栖地布景解锁条件或吸引小栖地。</li>' +
      '<li><strong>稀有度</strong>：白色 1 星（收藏积分合计 23）、紫色 2 星（46）、金色 3 星（138）；目前没有蓝色生物。收藏积分档位：白 5/8/10，紫 10/16/20，金 30/48/60。</li>' +
      '<li><strong>沐雪季限定</strong>：2026-12-11 ~ 2027-02-22「沐雪季 · 冬日得闲时」，星海旅行 H84 区。页面上带「⛄ 沐雪季」标记。</li>' +
      '<li><strong>🌸 春季未开放</strong>：活跃季节为春季 / 夏季的春季系列（春水鱼游 19 / 滩岸铺春 14 / 虫鸣春晓 17，共 50 种），计入总图鉴但当前冬季版本不能捕捉；其中 ' + springHiddenCount + ' 条来自 BWIKI 暂时隐藏页，鹤顶粉蝶为在线页。</li>' +
      '<li><strong>用途 / 相关</strong>：详情弹窗列出该生物作为制作材料或食材可做的物品 / 菜肴，以及相关物品、相关友邻、星屿分布、万象科普与首次捕获文本。</li>' +
      '</ul>' +
      '</div>' +

      '<div class="about-card"><h2>收集进度</h2>' +
      '<p>在「游戏图鉴」勾选右上角圆点，或在「全生物速查」/ 详情弹窗点「标记已收集」，即可记录已发现的生物；所有生物默认完整显示（名字、图标、条件与资料）。春季系列也计入总进度（分母 ' + ALL.length + '）。</p>' +
      '<p>收集进度保存在本机浏览器 localStorage（key <code>' + STORE_KEY + '</code>），每次勾选自动保存；换电脑 / 清缓存前用右上角「导出存档」下载 JSON，新设备用「导入存档」恢复。清空只清收集记录。</p>' +
      '</div>' +

      '<div class="about-card"><h2>数据来源 &amp; 更新</h2>' +
      '<ul>' +
      '<li>数据源：<a href="' + esc(m.source || 'https://wiki.biligame.com/xbgd/') + '" target="_blank" rel="noopener">星布谷地 BWIKI</a>「生物筛选 / 生物」页（玩家共建，文本 CC BY-SA 4.0）；春季 ' + springHiddenCount + ' 个隐藏页取自 BWIKI 页面原始 wikitext（2026-12-14 编辑暂时隐藏）与 <code>File:&lt;名称&gt;.png</code> 图标。</li>' +
      '<li>抓取时间：' + esc(m.crawledAt || '—') + '；Wiki 生物筛选页更新：' + esc((m.wikiIndexUpdated || '—').slice(0, 10)) + '，生物图鉴页更新：' + esc((m.wikiBioPageUpdated || '—').slice(0, 10)) + '，分组定义更新：' + esc((m.wikiGadgetUpdated || '—').slice(0, 10)) + '。</li>' +
      '<li>用途 / 解锁小栖地 / 相关友邻通过 BWIKI 语义查询反查；收藏积分按 Wiki 模板规则依稀有度计算。游戏：《星布谷地》© 米哈游 / HoYoverse。</li>' +
      '<li>资料为玩家整理，版本更新后以游戏内为准；如需重新抓取，见同目录 README / HANDOFF。</li>' +
      '</ul>' +
      '</div>';
  }

  /* ---------- 事件绑定 ---------- */
  function switchTab(tab) {
    state.tab = tab;
    $$('.tab', els.tabs).forEach(t => t.classList.toggle('on', t.dataset.tab === tab));
    Object.keys(els.panels).forEach(k => { els.panels[k].hidden = k !== tab; });
    if (tab === 'codex') renderCodex();
    else if (tab === 'wiki') renderWikiGrid();
    else if (tab === 'about') renderAbout();
  }

  function renderActivePanel() {
    if (state.tab === 'codex') renderCodex();
    else if (state.tab === 'wiki') renderWikiGrid();
    else if (state.tab === 'about') renderAbout();
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    els.toast.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      els.toast.classList.remove('show');
      setTimeout(() => { els.toast.hidden = true; }, 220);
    }, 2200);
  }

  function exportSave() {
    const found = {};
    Array.from(state.found).sort().forEach(n => { found[n] = true; });
    const payload = {
      app: 'xbgd-creature-guide',
      version: 1,
      exportedAt: new Date().toISOString(),
      count: state.found.size,
      found: found
    };
    const now = new Date();
    const stamp = now.getFullYear() + pad2(now.getMonth() + 1) + pad2(now.getDate()) + '-' + pad2(now.getHours()) + pad2(now.getMinutes());
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '星布谷地生物图鉴_' + stamp + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('已导出 ' + state.found.size + ' 条收集记录');
  }

  function importSaveFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result || ''));
        let src = null;
        if (Array.isArray(obj)) src = obj;
        else if (obj && typeof obj === 'object') {
          src = obj.found || obj.checks || obj.opened || null;
        }
        if (src == null) throw new Error('missing found');
        let names = [];
        if (Array.isArray(src)) names = src.filter(n => typeof n === 'string');
        else if (typeof src === 'object') names = Object.keys(src).filter(k => src[k]);
        const valid = Array.from(new Set(names.filter(n => BY_NAME.has(n))));
        if (!valid.length) {
          showToast('没有找到可导入的有效生物记录');
          return;
        }
        if (state.found.size && !window.confirm('将导入 ' + valid.length + ' 条已收集记录，并替换当前 ' + state.found.size + ' 条记录，继续？')) {
          return;
        }
        state.found = new Set(valid);
        saveFound(true);
        updateStatus();
        renderActivePanel();
        showToast('已导入 ' + valid.length + ' 条收集记录');
      } catch (e) {
        showToast('导入失败：不是有效的 JSON 存档');
      } finally {
        els.fileImport.value = '';
      }
    };
    reader.onerror = () => { showToast('读取文件失败'); els.fileImport.value = ''; };
    reader.readAsText(file, 'utf-8');
  }

  function bindEvents() {
    els.tabs.addEventListener('click', e => {
      const b = e.target.closest('.tab');
      if (b) switchTab(b.dataset.tab);
    });

    // 游戏图鉴
    els.codexCats.addEventListener('click', e => {
      const b = e.target.closest('button[data-cat]');
      if (!b) return;
      state.codex.cat = b.dataset.cat;
      renderCodex();
    });
    els.codexQ.addEventListener('input', () => {
      state.codex.q = els.codexQ.value;
      renderCodex();
    });
    els.codexStatus.addEventListener('click', e => {
      const b = e.target.closest('button[data-status]');
      if (!b) return;
      state.codex.status = b.dataset.status;
      renderCodex();
    });
    els.codexBody.addEventListener('click', e => {
      const allBtn = e.target.closest('.js-group-all');
      if (allBtn) {
        e.stopPropagation();
        const sec = allBtn.closest('.group-sec');
        if (sec) toggleGroupFound(sec);
        return;
      }
      const check = e.target.closest('.js-tile-check');
      if (check) {
        e.stopPropagation();
        const tile = check.closest('.js-tile');
        if (tile) toggleFound(tile.dataset.name);
        return;
      }
      const head = e.target.closest('.group-head');
      if (head) {
        const sec = head.closest('.group-sec');
        if (sec) {
          const g = sec.dataset.group;
          state.codex.collapsed[g] = !state.codex.collapsed[g];
          renderCodex();
        }
        return;
      }
      const tile = e.target.closest('.js-tile');
      if (tile) openModal(tile.dataset.name);
    });
    els.codexBody.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.target.closest('button')) return;
      const head = e.target.closest('.group-head');
      if (head) {
        e.preventDefault();
        const sec = head.closest('.group-sec');
        if (sec) {
          state.codex.collapsed[sec.dataset.group] = !state.codex.collapsed[sec.dataset.group];
          renderCodex();
        }
        return;
      }
      const tile = e.target.closest('.js-tile');
      if (tile) { e.preventDefault(); openModal(tile.dataset.name); }
    });

    // 全生物速查
    els.wikiGrid.addEventListener('click', e => {
      const btn = e.target.closest('.js-toggle-found');
      if (btn) {
        e.stopPropagation();
        const card = btn.closest('.js-card');
        if (card) toggleFound(card.dataset.name);
        return;
      }
      const card = e.target.closest('.js-card');
      if (card) openModal(card.dataset.name);
    });
    els.wikiGrid.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.target.closest('button')) return;
      const card = e.target.closest('.js-card');
      if (card) { e.preventDefault(); openModal(card.dataset.name); }
    });

    // 弹窗
    els.modal.addEventListener('click', e => {
      if (e.target === els.modal) { closeModal(); return; }
      if (e.target.closest('.js-close-modal')) { closeModal(); return; }
      if (e.target.closest('.js-modal-toggle')) {
        if (state.modal) toggleFound(state.modal.name);
      }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && state.modal) closeModal();
    });

    // 存档
    $('#btn-export').addEventListener('click', exportSave);
    $('#btn-import').addEventListener('click', () => els.fileImport.click());
    els.fileImport.addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      if (f) importSaveFile(f);
    });
    $('#btn-reset').addEventListener('click', () => {
      if (!state.found.size) { showToast('当前没有可清空的收集记录'); return; }
      if (!window.confirm('确定清空全部 ' + state.found.size + ' 条已收集记录？')) return;
      state.found.clear();
      saveFound(true);
      updateStatus();
      renderActivePanel();
      if (state.modal) renderModal();
      showToast('已清空收集记录');
    });
  }

  /* ---------- 初始化 ---------- */
  function init() {
    loadFound();
    if (!storageAvailable()) {
      els.saveState.textContent = '当前浏览器无法保存进度（localStorage 不可用）';
    }
    els.statTotal.textContent = ALL.length;
    els.totalWater.textContent = totalByCat(CATS[0]);
    els.totalLand.textContent = totalByCat('陆生生物');
    els.totalCoast.textContent = totalByCat('海岸生物');
    initWikiControls();
    renderAbout();
    updateStatus();
    renderCodex();
    renderWikiGrid();
    syncWikiChips();
    bindEvents();
  }

  init();
})();
