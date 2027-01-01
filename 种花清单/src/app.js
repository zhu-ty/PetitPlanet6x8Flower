(function () {
  'use strict';

  const D = window.FLOWER_DATA;
  if (!D) return alert('data.js 没加载成功，请确认文件和 index.html 在同一个文件夹。');

  const STORE_KEY = 'xbgd-flower-checklist-v1';
  const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥'];
  const CELLS = D.cells;
  const FINALS = D.finals || [];          // 23 个最终产物（不再当父本）
  const FINAL_NAMES = new Set(FINALS.map(f => f.name));
  const FLOWERS = D.flowers;
  const SPECIES = new Map(D.species.map(s => [s.name, s]));
  const TOTAL_PLANTS = CELLS.length * 4;
  // 第 8 行之后是「额外杂交区」（2026-12 新增的矮牵牛），不改动原来的 8×6
  const EXTRA_FROM = D.rows || 8;
  const EXTRA_CELLS = CELLS.filter(c => c.r >= EXTRA_FROM);

  // 稀有度：0 白（基础色，不退化）、1 蓝、2 紫、3 金
  const QNAME = ['白', '蓝', '紫', '金'];
  const QPICK = [0, 7, 6, 5];             // 采摘多少次会退化

  const gridEl = document.getElementById('grid');
  const finalsEl = document.getElementById('final-list');
  const shortfallEl = document.getElementById('shortfall');
  const barEl = document.getElementById('bar-fill');
  const doneEl = document.getElementById('stat-done');
  const cellsEl = document.getElementById('stat-cells');
  const cellsTotalEl = document.getElementById('stat-cells-total');
  const leftEl = document.getElementById('stat-left');
  const totalEl = document.getElementById('stat-total');
  const saveEl = document.getElementById('save-state');
  const toastEl = document.getElementById('toast');

  let state = {};        // 48 格的种植进度，key = r-col
  let storageOK = true;
  let saveTimer = null;

  /* ---------- 数据小工具 ---------- */
  const keyOf = (r, c) => r + '-' + c;
  const icon = n => (FLOWERS[n] ? FLOWERS[n].icon : '');
  const spOf = n => (FLOWERS[n] ? FLOWERS[n].sp : '');
  const isHybrid = n => !!(FLOWERS[n] && FLOWERS[n].hybrid);
  const qOf = n => {
    const f = FLOWERS[n];
    return f && typeof f.quality === 'number' ? f.quality : 0;
  };
  const qName = n => QNAME[qOf(n)] || '白';
  const qDesc = n => qOf(n) === 0
    ? '白色（基础色，不褪色）'
    : qName(n) + '色（摘 ' + QPICK[qOf(n)] + ' 次退化）';
  const qDot = n => '<i class="rar r' + qOf(n) + '" aria-hidden="true"></i>';

  function normalize(src) {
    const out = {};
    if (!src || typeof src !== 'object') return out;
    for (const k in src) {
      const v = src[k];
      if (!Array.isArray(v)) continue;
      const arr = [0, 1, 2, 3].map(i => v[i] === true || v[i] === 1 || v[i] === 'true');
      if (arr.some(Boolean)) out[k] = arr;
    }
    return out;
  }

  /* ---------- 渲染网格 ---------- */
  function colHTML(name, isResult) {
    const hybrid = !isResult && isHybrid(name);
    const final = isResult && FINAL_NAMES.has(name);
    let tip;
    if (isResult) {
      tip = final
        ? '成品 · ' + qDesc(name) + '：种到下方成品区，正常采摘'
        : '中间产物 · ' + qDesc(name) + '：之后还要当父本，别摘光';
    } else if (hybrid) {
      tip = '杂交花原料 · ' + qDesc(name) + '：别摘，留着继续配种';
    } else {
      tip = '基础色原料 · ' + qDesc(name) + '：可以每天摘 1 朵';
    }
    return (
      '<div class="col">' +
      '<div class="chip' + (hybrid ? ' hybrid' : '') + '" title="' + tip + '">' +
      '<img src="' + icon(name) + '" alt="" draggable="false">' +
      '<i class="rar r' + qOf(name) + '" aria-hidden="true"></i>' +
      (hybrid ? '<span class="keep">勿</span>' : '') +
      (final ? '<span class="final-tag">成</span>' : '') +
      '</div>' +
      '<div class="cbs' + (isResult ? ' placeholder' : '') + '"></div>' +
      '<div class="fname' + (isResult ? ' result' : '') + (name.length >= 5 ? ' long' : '') + '">' + name + '</div>' +
      '</div>'
    );
  }

  function cellHTML(cell) {
    const sp = SPECIES.get(cell.sp) || { fill: '#fffdf8', line: '#c8ac68' };
    const k = keyOf(cell.r, cell.col);
    return (
      '<article class="cell" data-key="' + k + '" data-a="' + cell.a + '" data-b="' + cell.b + '"' +
      ' style="--fill:' + sp.fill + ';--line:' + sp.line + '">' +
      '<div class="head">' +
      '<span class="sp">' + cell.sp +
      '<span class="region">（' + (sp.region || '') + '）</span></span>' +
      '<span class="idx">' + (CIRCLED[cell.idx] || '') + '</span>' +
      '<span class="spacer"></span>' +
      '<button class="quick" data-quick="1" title="本格 4 株一起勾上 / 取消">全选</button>' +
      '<span class="prog">0/4</span>' +
      '</div>' +
      '<div class="row">' +
      colHTML(cell.a, false) +
      '<span class="op">+</span>' +
      colHTML(cell.b, false) +
      '<span class="op">=</span>' +
      colHTML(cell.res, true) +
      '</div>' +
      '</article>'
    );
  }

  function buildGrid() {
    let html = '';
    let sepDone = false;
    CELLS.forEach(cell => {
      if (!sepDone && EXTRA_CELLS.length && cell.r >= EXTRA_FROM) {
        sepDone = true;
        const sps = Array.from(new Set(EXTRA_CELLS.map(c => c.sp)));
        html +=
          '<div class="extra-sep">' +
          '<span class="extra-title">' + (sps.length === 1 ? sps[0] + ' · ' : '') + '额外杂交区' +
          '<em>新花 · ' + EXTRA_CELLS.length + ' 个组合 · 排在 6×8 布局下面，不动原来的格子</em></span>' +
          '<span class="extra-hint">' +
          EXTRA_CELLS.map(c => c.a + ' + ' + c.b + ' → ' + c.res).join('　·　') +
          '（玩家整理，游戏未公布，暂无实测）</span>' +
          '</div>';
      }
      html += cellHTML(cell);
    });
    gridEl.innerHTML = html;
  }

  /* ---------- 勾选框（建一次，事件挂网格上） ---------- */
  function buildBoxes() {
    // 把 4 个复选框插到两个父本的 .cbs 里
    CELLS.forEach(cell => {
      const el = gridEl.querySelector('[data-key="' + keyOf(cell.r, cell.col) + '"]');
      const cbs = el.querySelectorAll('.cbs');
      [['a', 0, 1], ['b', 2, 3]].forEach(([p, i0, i1]) => {
        const target = p === 'a' ? cbs[0] : cbs[1];
        const name = p === 'a' ? cell.a : cell.b;
        target.innerHTML =
          '<input type="checkbox" data-i="' + i0 + '" aria-label="第 1 株 ' + name + '" title="第 1 株 ' + name + '">' +
          '<input type="checkbox" data-i="' + i1 + '" aria-label="第 2 株 ' + name + '" title="第 2 株 ' + name + '">';
      });
    });
  }

  /* ---------- 成品花速查（静态清单，按品种分组） ---------- */
  function paintFinals() {
    if (!finalsEl) return;
    const bySp = new Map(D.species.map(s => [s.name, []]));
    FINALS.forEach(f => {
      if (bySp.has(f.sp)) bySp.get(f.sp).push(f);
    });
    finalsEl.innerHTML = D.species.map(sp => {
      const items = bySp.get(sp.name);
      if (!items || !items.length) return '';
      return (
        '<div class="sp-block">' +
        '<div class="sp-name">' + sp.name +
        '<span class="region">（' + (sp.region || '') + '）</span></div>' +
        '<div class="sp-items">' +
        items.map(f =>
          '<span class="item final-item" title="由 第' + (f.fromR + 1) + '行第' + (f.fromCol + 1) +
          '列 的组合产出 · 稀有度：' + qDesc(f.name) + '">' +
          '<img src="' + icon(f.name) + '" alt="">' +
          '<span>' + f.name + '</span>' +
          '<b class="q q' + qOf(f.name) + '">' + qName(f.name) + '</b>' +
          '</span>'
        ).join('') +
        '</div></div>'
      );
    }).join('');
  }

  /* ---------- 状态 ---------- */
  function applyState() {
    CELLS.forEach(cell => {
      const el = gridEl.querySelector('[data-key="' + keyOf(cell.r, cell.col) + '"]');
      if (!el) return;
      const arr = state[keyOf(cell.r, cell.col)] || [false, false, false, false];
      el.querySelectorAll('input[type=checkbox]').forEach(cb => {
        cb.checked = !!arr[+cb.dataset.i];
      });
      paintCell(el, arr);
    });
    paintTotals();
  }

  function paintCell(el, arr) {
    const n = arr.filter(Boolean).length;
    el.querySelector('.prog').textContent = n + '/4';
    el.classList.toggle('done', n === 4);
  }

  function countDone() {
    let plants = 0, cells = 0;
    CELLS.forEach(cell => {
      const arr = state[keyOf(cell.r, cell.col)];
      if (!arr) return;
      const n = arr.filter(Boolean).length;
      plants += n;
      if (n === 4) cells++;
    });
    return { plants, cells };
  }

  function paintTotals() {
    const { plants, cells } = countDone();
    doneEl.textContent = plants;
    cellsEl.textContent = cells;
    leftEl.textContent = TOTAL_PLANTS - plants;
    totalEl.textContent = TOTAL_PLANTS;
    if (cellsTotalEl) cellsTotalEl.textContent = CELLS.length;
    barEl.style.width = (plants / TOTAL_PLANTS * 100).toFixed(1) + '%';
    paintShortfall();
  }

  /* ---------- 还差的花（每个品种都保留一行，空行也有意义） ---------- */
  function paintShortfall() {
    const need = new Map();
    const add = (n, k, v) => {
      let o = need.get(n);
      if (!o) { o = { need: 0, done: 0 }; need.set(n, o); }
      o[k] += v;
    };

    CELLS.forEach(cell => {
      add(cell.a, 'need', 2);
      add(cell.b, 'need', 2);
      const arr = state[keyOf(cell.r, cell.col)];
      if (arr) {
        add(cell.a, 'done', (arr[0] ? 1 : 0) + (arr[1] ? 1 : 0));
        add(cell.b, 'done', (arr[2] ? 1 : 0) + (arr[3] ? 1 : 0));
      }
    });

    let html = '';
    D.species.forEach(sp => {
      const items = [];
      need.forEach((v, name) => {
        if (spOf(name) !== sp.name) return;
        const left = v.need - v.done;
        if (left > 0) {
          items.push(
            '<span class="item" title="共需 ' + v.need + ' 株，已种 ' + v.done + ' 株 · 稀有度：' + qDesc(name) + '">' +
            '<img src="' + icon(name) + '" alt="">' + qDot(name) +
            '<span>' + name + '</span><b>×' + left + '</b></span>'
          );
        }
      });
      html +=
        '<div class="sp-block' + (items.length ? '' : ' is-empty') + '">' +
        '<div class="sp-name">' + sp.name +
        '<span class="region">（' + (sp.region || '') + '）</span></div>' +
        '<div class="sp-items">' +
        (items.length
          ? items.join('')
          : '<span class="sp-empty">空 · 原料已齐，新花可随便收</span>') +
        '</div>' +
        '</div>';
    });
    shortfallEl.innerHTML = html;
  }

  /* ---------- 保存 ---------- */
  function stamp(d) {
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }

  function persist(showTime) {
    if (!storageOK) return;
    try {
      // 成品区改成了静态清单，不再有 harvest；旧存档里的 harvest 字段会被忽略
      localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, checks: state, savedAt: Date.now() }));
      if (showTime !== false) {
        const d = new Date();
        saveEl.textContent = '已保存 ' + d.toLocaleTimeString('zh-CN', { hour12: false });
        saveEl.classList.add('on');
      }
    } catch (e) {
      storageOK = false;
      saveEl.textContent = '浏览器不允许本地存储，请用「导出存档」备份';
      saveEl.classList.remove('on');
    }
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => persist(true), 200);
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const obj = JSON.parse(raw);
      state = normalize(obj.checks || obj);
      saveEl.textContent = '已读取上次进度';
      saveEl.classList.add('on');
    } catch (e) {
      storageOK = false;
      saveEl.textContent = '浏览器不允许本地存储，请用「导出存档」备份';
    }
  }

  /* ---------- 交互 ---------- */
  function toggleAll(el) {
    const k = el.dataset.key;
    const arr = state[k] || [false, false, false, false];
    if (arr.every(Boolean)) delete state[k];
    else state[k] = [true, true, true, true];
    const now = state[k] || [false, false, false, false];
    el.querySelectorAll('input[type=checkbox]').forEach(cb => { cb.checked = !!now[+cb.dataset.i]; });
    paintCell(el, now);
    paintTotals();
    scheduleSave();
  }

  gridEl.addEventListener('change', e => {
    const cb = e.target.closest('input[type=checkbox]');
    if (!cb) return;
    const el = cb.closest('.cell');
    const k = el.dataset.key;
    const arr = state[k] || [false, false, false, false];
    arr[+cb.dataset.i] = cb.checked;
    if (arr.some(Boolean)) state[k] = arr; else delete state[k];
    paintCell(el, arr);
    paintTotals();
    scheduleSave();
  });

  gridEl.addEventListener('click', e => {
    const btn = e.target.closest('button.quick');
    if (!btn) return;
    toggleAll(btn.closest('.cell'));
  });

  /* ---------- 导入导出 ---------- */
  const toastTimer = { id: 0 };

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer.id);
    toastTimer.id = setTimeout(() => { toastEl.hidden = true; }, 2000);
  }

  document.getElementById('btn-export').addEventListener('click', () => {
    const payload = {
      app: 'xbgd-flower-checklist',
      version: 1,
      exportedAt: new Date().toISOString(),
      rows: D.rows,
      cols: D.cols,
      checks: state
    };
    const blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '星布谷地种花清单_' + stamp(new Date()) + '.json';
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
        const src = obj && obj.checks ? obj.checks : obj;
        if (!src || typeof src !== 'object') throw new Error('不是这个清单的存档');
        const next = normalize(src);
        if (!confirm('导入会覆盖当前的种植进度（' + countDone().plants + ' 株 → ' +
          Object.keys(next).length + ' 个格子有勾选）。确定吗？')) return;
        state = next;
        applyState();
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
    if (!Object.keys(state).length) return toast('现在本来就是空的');
    if (!confirm('清空所有勾选？这一步不能撤销，建议先「导出存档」。')) return;
    state = {};
    applyState();
    persist(true);
    toast('已清空');
  });

  window.addEventListener('storage', e => {
    if (e.key !== STORE_KEY || !e.newValue) return;
    try {
      const obj = JSON.parse(e.newValue);
      state = normalize(obj.checks || obj);
      applyState();
      toast('已同步另一个标签页的改动');
    } catch (err) { /* 忽略 */ }
  });

  /* ---------- 启动 ---------- */
  buildGrid();
  buildBoxes();
  paintFinals();
  load();
  applyState();

  // 没有存档时给个引导
  if (!Object.keys(state).length) {
    saveEl.textContent = '勾选后会自动保存在本机';
  }
})();
