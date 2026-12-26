(function () {
  'use strict';

  const D = window.RECIPE_DATA;
  if (!D) return alert('data.js 没加载成功，请确认文件和 index.html 在同一个文件夹。');

  const STORE_KEY = 'xbgd-recipe-cooked-v1';
  const RECIPES = D.recipes;
  const TOTAL = RECIPES.length;
  const NAMES = new Set(RECIPES.map(r => r.name));
  const KIND_ORDER = ['普通', '秘制', '什锦', '盛宴', '失败'];
  const DIFF_ORDER = ['简单', '招牌', '宴客', '秘制'];

  const cooked = {};
  let filter = {
    kind: 'all', diff: 'all', q: 'all', tool: 'all', effect: 'all',
    qtext: '', sort: 'no', onlyUndone: false
  };
  let saveTimer = null;

  const els = {
    kindFilter: document.getElementById('kind-filter'),
    diffFilter: document.getElementById('diff-filter'),
    qualityFilter: document.getElementById('quality-filter'),
    toolFilter: document.getElementById('tool-filter'),
    effectFilter: document.getElementById('effect-filter'),
    sortBy: document.getElementById('sort-by'),
    search: document.getElementById('search'),
    onlyUndone: document.getElementById('only-undone'),
    grid: document.getElementById('recipe-grid'),
    noResult: document.getElementById('no-result'),
    filterCount: document.getElementById('filter-count'),
    bar: document.getElementById('bar-fill'),
    statDone: document.getElementById('stat-done'),
    statTotal: document.getElementById('stat-total'),
    statLeft: document.getElementById('stat-left'),
    statPurple: document.getElementById('stat-purple'),
    statGold: document.getElementById('stat-gold'),
    saveState: document.getElementById('save-state'),
    toast: document.getElementById('toast')
  };

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const pad3 = n => String(n).padStart(3, '0');
  const RARITY = { 1: '白', 3: '蓝', 4: '紫', 5: '金' };

  function ingHTML(s) {
    return esc(s).replace(/(紫色[^\s/]+|金色[^\s/]+)/g, m =>
      '<span class="' + (m.charAt(0) === '紫' ? 'ing-q2' : 'ing-q3') + '">' + m + '</span>');
  }

  function qBadge(q) {
    if (q === 3) return '<span class="qbadge q3">金色食材</span>';
    if (q === 2) return '<span class="qbadge q2">紫色食材</span>';
    return '<span class="qbadge q0">无要求</span>';
  }

  function diffBadge(d) {
    const cls = d === '简单' ? 'diff-simple' : d === '招牌' ? 'diff-sign' : d === '宴客' ? 'diff-banquet' : 'diff-secret';
    return '<span class="diff ' + cls + '">' + esc(d) + '</span>';
  }

  function kindBadge(r) {
    if (r.kind === '普通') return diffBadge(r.difficulty);
    const cls = r.kind === '秘制' ? 'k-secret' : r.kind === '什锦' ? 'k-mix' : r.kind === '盛宴' ? 'k-feast' : 'k-fail';
    let h = '<span class="kind ' + cls + '">' + esc(r.kind === '失败' ? '失败产物' : r.kind) + '</span>';
    if (r.kind === '秘制' && r.origin) {
      h += '<span class="origin">' + esc(r.origin === '友邻' ? '友邻食谱' : r.origin) + '</span>';
    }
    return h;
  }

  function rarityDot(r) {
    if (!RARITY[r.rarity]) return '';
    return '<i class="rar r' + r.rarity + '" title="菜肴稀有度：' + RARITY[r.rarity] + '"></i>';
  }

  function metaHTML(r) {
    let h = '';
    if (r.tool) h += '<span class="meta-item">' + esc(r.tool) + '</span>';
    if (r.level) h += '<span class="meta-item">' + esc(r.level) + '</span>';
    if (r.stamina) h += '<span class="meta-item stam">＋' + r.stamina + ' 力气</span>';
    if (r.effect) {
      h += '<span class="meta-item eff">' + esc(r.effect) +
        (r.effectExtra ? ' ×' + esc(r.effectExtra) : '') + '</span>';
    }
    if (r.flavor) h += '<span class="meta-item flav">' + esc(r.flavor) + '</span>';
    return h;
  }

  function subHTML(r) {
    if (r.kind === '盛宴') return '奇迹盛宴 · 由「' + esc(r.type) + '」类菜概率产出';
    if (r.kind === '失败') return '失败产物 · ' + esc(r.tool || '烹饪失败');
    if (r.kind === '什锦') return esc([r.type, r.sub, '任意素菜 / 荤菜'].filter(Boolean).join(' · '));
    return esc([r.type, r.sub].filter(Boolean).join(' · '));
  }

  function ingBlockHTML(r) {
    if (r.kind === '盛宴') {
      return '<div class="rc-ing no-fixed">没有固定配方：烹饪「' + esc(r.type) + '」类菜时概率产出。</div>';
    }
    if (r.kind === '失败') {
      return '<div class="rc-ing no-fixed">烹饪失败时产出（厨具：' + esc(r.tool || '—') +
        '）；稀有度白色（图标为紫色）。</div>';
    }
    return '<div class="rc-ing">' + ingHTML(r.ingredients) + '</div>';
  }

  function linksHTML(r) {
    let h = '';
    if (r.upgrade) h += '<span class="ev up">升阶 → ' + esc(r.upgrade) + '</span>';
    if (r.upgradeFrom && r.upgradeFrom.length) {
      h += '<span class="ev from">可由 ' + esc(r.upgradeFrom.join('、')) + ' 升阶</span>';
    }
    if (r.kind !== '盛宴' && r.kind !== '失败' && r.feast) {
      h += '<span class="ev feast">盛宴 → ' + esc(r.feast) + '</span>';
    }
    if (r.kind !== '盛宴' && r.kind !== '失败' && r.failure) {
      h += '<span class="ev fail">失败 → ' + esc(r.failure) + '</span>';
    }
    return h ? '<div class="rc-links">' + h + '</div>' : '';
  }

  function searchText(r) {
    return [r.name, r.ingredients, r.effect, r.flavor, r.type, r.sub, r.tool,
      r.difficulty, r.kind, r.origin, r.upgrade, r.upgradeFrom.join(' '),
      r.feast, r.failure].join(' ').toLowerCase();
  }

  function cardHTML(r) {
    return (
      '<article class="recipe-card q' + r.quality + '" data-name="' + esc(r.name) + '"' +
      ' data-kind="' + esc(r.kind) + '" data-diff="' + esc(r.difficulty) + '"' +
      ' data-quality="' + r.quality + '" data-tool="' + esc(r.tool) + '"' +
      ' data-effect="' + esc(r.effectName) + '" data-search="' + esc(searchText(r)) + '">' +
      '<div class="rc-head">' +
      '<img class="rc-icon" src="' + esc(r.icon) + '" alt="" loading="lazy">' +
      '<div class="rc-title">' +
      '<div class="rc-top"><span class="no">#' + (r.no ? pad3(r.no) : '—') + '</span>' +
      rarityDot(r) + kindBadge(r) +
      (r.kind === '盛宴' || r.kind === '失败' ? '' : qBadge(r.quality)) + '</div>' +
      '<h3>' + esc(r.name) + '</h3>' +
      '<div class="rc-sub">' + subHTML(r) + '</div>' +
      '</div></div>' +
      ingBlockHTML(r) +
      linksHTML(r) +
      '<div class="rc-meta">' + metaHTML(r) + '</div>' +
      '<label class="cook-row"><input type="checkbox" data-name="' + esc(r.name) + '"> 做过这道菜</label>' +
      '</article>'
    );
  }

  function currentList() {
    const q = filter.qtext;
    let list = RECIPES.filter(r => {
      if (filter.kind !== 'all' && r.kind !== filter.kind) return false;
      if (filter.diff !== 'all' && r.difficulty !== filter.diff) return false;
      if (filter.q !== 'all' && String(r.quality) !== filter.q) return false;
      if (filter.tool !== 'all' && r.tool !== filter.tool) return false;
      if (filter.effect !== 'all' && r.effectName !== filter.effect) return false;
      if (filter.onlyUndone && cooked[r.name]) return false;
      if (q && searchText(r).indexOf(q) < 0) return false;
      return true;
    });
    if (filter.sort === 'stamina') {
      list.sort((a, b) => (b.stamina - a.stamina) || (a.no - b.no));
    } else if (filter.sort === 'difficulty') {
      list.sort((a, b) => (DIFF_ORDER.indexOf(a.difficulty) - DIFF_ORDER.indexOf(b.difficulty)) || (a.no - b.no));
    } else {
      list.sort((a, b) =>
        (KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)) ||
        (a.no - b.no) || a.name.localeCompare(b.name));
    }
    return list;
  }

  function renderList() {
    const list = currentList();
    els.grid.innerHTML = list.map(cardHTML).join('');
    list.forEach(r => {
      if (!cooked[r.name]) return;
      const el = els.grid.querySelector('.recipe-card[data-name="' + cssEsc(r.name) + '"]');
      if (el) {
        el.classList.add('done');
        const cb = el.querySelector('input[type=checkbox]');
        if (cb) cb.checked = true;
      }
    });
    els.filterCount.textContent = '显示 ' + list.length + ' / ' + TOTAL + ' 道';
    els.noResult.hidden = list.length !== 0;
  }

  function cssEsc(s) {
    return String(s).replace(/["\\]/g, '\\$&');
  }

  /* ---------- 筛选控件 ---------- */
  function renderKindFilter() {
    const counts = {};
    RECIPES.forEach(r => { counts[r.kind] = (counts[r.kind] || 0) + 1; });
    const items = [{ key: 'all', label: '全部', n: TOTAL }].concat(
      KIND_ORDER.map(k => ({ key: k, label: k === '失败' ? '失败产物' : k, n: counts[k] || 0 }))
    );
    els.kindFilter.innerHTML = items.map(it =>
      '<button class="chip-btn' + (filter.kind === it.key ? ' on' : '') + '" data-kind="' + it.key + '">' +
      esc(it.label) + ' <span class="chip-n">' + it.n + '</span></button>'
    ).join('');
  }

  function renderDiffFilter() {
    const counts = {};
    RECIPES.forEach(r => { counts[r.difficulty] = (counts[r.difficulty] || 0) + 1; });
    els.diffFilter.innerHTML = '<option value="all">全部难度</option>' +
      DIFF_ORDER.filter(d => counts[d]).map(d =>
        '<option value="' + esc(d) + '">' + esc(d) + '（' + counts[d] + '）</option>'
      ).join('');
  }

  function renderQualityFilter() {
    const counts = { 0: 0, 2: 0, 3: 0 };
    RECIPES.forEach(r => { counts[r.quality]++; });
    const items = [
      { key: 'all', label: '全部要求', n: TOTAL },
      { key: '0', label: '无要求', n: counts[0] },
      { key: '2', label: '紫色食材', n: counts[2] },
      { key: '3', label: '金色食材', n: counts[3] }
    ];
    els.qualityFilter.innerHTML = items.map(it =>
      '<button class="chip-btn qchip' + (filter.q === it.key ? ' on' : '') +
      '" data-q="' + it.key + '">' + esc(it.label) + ' <span class="chip-n">' + it.n + '</span></button>'
    ).join('');
  }

  function renderSelects() {
    const tools = [];
    const effects = [];
    RECIPES.forEach(r => {
      if (r.tool && tools.indexOf(r.tool) < 0) tools.push(r.tool);
      if (r.effectName && effects.indexOf(r.effectName) < 0) effects.push(r.effectName);
    });
    els.toolFilter.innerHTML = '<option value="all">全部厨具</option>' +
      tools.map(t => '<option value="' + esc(t) + '">' + esc(t) + '</option>').join('');
    els.effectFilter.innerHTML = '<option value="all">全部效果</option>' +
      effects.map(e => '<option value="' + esc(e) + '">' + esc(e) + '</option>').join('');
  }

  /* ---------- 进度 / 存档 ---------- */
  function paintStats() {
    const done = Object.keys(cooked).filter(n => cooked[n]).length;
    els.statDone.textContent = done;
    els.statLeft.textContent = TOTAL - done;
    els.bar.style.width = (done / TOTAL * 100).toFixed(1) + '%';
  }

  function persist(showTime) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, cooked: cooked, savedAt: Date.now() }));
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

  function normalizeCooked(src) {
    const out = {};
    if (!src) return out;
    if (Array.isArray(src)) {
      src.forEach(n => { if (NAMES.has(n)) out[n] = true; });
      return out;
    }
    if (typeof src === 'object') {
      Object.keys(src).forEach(n => { if (NAMES.has(n) && src[n]) out[n] = true; });
    }
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const obj = JSON.parse(raw);
      Object.keys(cooked).forEach(k => delete cooked[k]);
      Object.assign(cooked, normalizeCooked(obj.cooked || obj.checks || obj));
      els.saveState.textContent = '已读取上次进度';
      els.saveState.classList.add('on');
    } catch (e) {
      els.saveState.textContent = '浏览器不允许本地存储，请用「导出存档」备份';
    }
  }

  /* ---------- 事件 ---------- */
  els.grid.addEventListener('change', e => {
    const cb = e.target.closest('input[type=checkbox]');
    if (!cb) return;
    const name = cb.dataset.name;
    if (cb.checked) cooked[name] = true; else delete cooked[name];
    const card = cb.closest('.recipe-card');
    card.classList.toggle('done', cb.checked);
    paintStats();
    if (filter.onlyUndone && cb.checked) renderList();
    scheduleSave();
  });

  els.kindFilter.addEventListener('click', e => {
    const b = e.target.closest('.chip-btn');
    if (!b) return;
    filter.kind = b.dataset.kind;
    els.kindFilter.querySelectorAll('.chip-btn').forEach(x => x.classList.toggle('on', x === b));
    renderList();
  });

  els.qualityFilter.addEventListener('click', e => {
    const b = e.target.closest('.chip-btn');
    if (!b) return;
    filter.q = b.dataset.q;
    els.qualityFilter.querySelectorAll('.chip-btn').forEach(x => x.classList.toggle('on', x === b));
    renderList();
  });

  els.diffFilter.addEventListener('change', () => { filter.diff = els.diffFilter.value; renderList(); });
  els.toolFilter.addEventListener('change', () => { filter.tool = els.toolFilter.value; renderList(); });
  els.effectFilter.addEventListener('change', () => { filter.effect = els.effectFilter.value; renderList(); });
  els.sortBy.addEventListener('change', () => { filter.sort = els.sortBy.value; renderList(); });
  els.search.addEventListener('input', () => { filter.qtext = els.search.value.trim().toLowerCase(); renderList(); });
  els.onlyUndone.addEventListener('change', () => { filter.onlyUndone = els.onlyUndone.checked; renderList(); });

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
      app: 'xbgd-recipe-guide',
      version: 1,
      exportedAt: new Date().toISOString(),
      cooked: cooked
    };
    const blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '星布谷地食谱_进度_' + stamp(new Date()) + '.json';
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
        const src = obj && obj.cooked ? obj.cooked : (obj && obj.checks ? obj.checks : obj);
        const next = normalizeCooked(src);
        if (!confirm('导入会覆盖当前的「做过」记录（' + Object.keys(cooked).length +
          ' 道 → ' + Object.keys(next).length + ' 道）。确定吗？')) return;
        Object.keys(cooked).forEach(k => delete cooked[k]);
        Object.assign(cooked, next);
        renderList();
        paintStats();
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
    if (!Object.keys(cooked).length) return toast('现在本来就是空的');
    if (!confirm('清空所有「做过」记录？这一步不能撤销，建议先「导出存档」。')) return;
    Object.keys(cooked).forEach(k => delete cooked[k]);
    renderList();
    paintStats();
    persist(true);
    toast('已清空');
  });

  window.addEventListener('storage', e => {
    if (e.key !== STORE_KEY || !e.newValue) return;
    try {
      const obj = JSON.parse(e.newValue);
      Object.keys(cooked).forEach(k => delete cooked[k]);
      Object.assign(cooked, normalizeCooked(obj.cooked || obj.checks || obj));
      renderList();
      paintStats();
      toast('已同步另一个标签页的改动');
    } catch (err) { /* 忽略 */ }
  });

  /* ---------- 启动 ---------- */
  els.statTotal.textContent = TOTAL;
  let purple = 0, gold = 0;
  RECIPES.forEach(r => {
    if (r.quality === 2) purple++;
    if (r.quality === 3) gold++;
  });
  els.statPurple.textContent = purple;
  els.statGold.textContent = gold;

  renderKindFilter();
  renderDiffFilter();
  renderQualityFilter();
  renderSelects();
  load();
  renderList();
  paintStats();

  if (!Object.keys(cooked).length) {
    els.saveState.textContent = '勾选后会自动保存在本机';
  }
})();
