(function () {
  'use strict';

  const D = window.FLOWER_DATA;
  if (!D) return alert('data.js 没加载成功，请确认文件和 index.html 在同一个文件夹。');

  const STORE_KEY = 'xbgd-flower-checklist-v1';
  const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥'];
  const CELLS = D.cells;
  const FINALS = D.finals || [];          // 25 个最终产物（不再当父本）
  const FLOWERS = D.flowers;
  const SPECIES = new Map(D.species.map(s => [s.name, s]));
  const TOTAL_PLANTS = CELLS.length * 4;
  const TOTAL_CELLS = CELLS.length;
  const TOTAL_HARVEST = FINALS.length * 4;

  const gridEl = document.getElementById('grid');
  const grid5El = document.getElementById('grid5');
  const harvestCountEl = document.getElementById('harvest-count');
  const shortfallEl = document.getElementById('shortfall');
  const barEl = document.getElementById('bar-fill');
  const doneEl = document.getElementById('stat-done');
  const cellsEl = document.getElementById('stat-cells');
  const leftEl = document.getElementById('stat-left');
  const totalEl = document.getElementById('stat-total');
  const saveEl = document.getElementById('save-state');
  const toastEl = document.getElementById('toast');

  let state = {};        // 48 格的种植进度，key = r-col
  let harvest = {};      // 25 种成品花的收集进度，key = 花名
  let storageOK = true;
  let saveTimer = null;

  /* ---------- 数据小工具 ---------- */
  const keyOf = (r, c) => r + '-' + c;
  const icon = n => (FLOWERS[n] ? FLOWERS[n].icon : '');
  const spOf = n => (FLOWERS[n] ? FLOWERS[n].sp : '');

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
  const isHybrid = n => !!(FLOWERS[n] && FLOWERS[n].hybrid);

  function colHTML(name, isResult) {
    const hybrid = !isResult && isHybrid(name);
    const tip = isResult
      ? '产物花：正常采摘，退化后重配即可'
      : (hybrid ? '杂交花原料：采摘会退化，别摘，留着继续配种'
                : '基础色原料：可以每天摘 1 朵，不影响杂交');
    return (
      '<div class="col">' +
      '<div class="chip' + (hybrid ? ' hybrid' : '') + '" title="' + tip + '">' +
      '<img src="' + icon(name) + '" alt="" draggable="false">' +
      (hybrid ? '<span class="keep">勿</span>' : '') +
      '</div>' +
      '<div class="cbs' + (isResult ? ' placeholder' : '') + '"></div>' +
      '<div class="fname' + (isResult ? ' result' : '') + '">' + name + '</div>' +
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
    gridEl.innerHTML = CELLS.map(cellHTML).join('');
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

  /* ---------- 成品花田（5×5，每种留 4 朵） ---------- */
  function finalCellHTML(f) {
    const sp = SPECIES.get(f.sp) || { fill: '#fffdf8', line: '#c8ac68', region: '' };
    const rowTip = '第' + (f.fromR + 1) + '行第' + (f.fromCol + 1) + '列的组合产出';
    return (
      '<article class="cell fcell" data-fkey="' + f.name + '" title="' + rowTip + '"' +
      ' style="grid-column:' + (f.col + 1) + ';grid-row:' + (f.r + 1) + ';--fill:' + sp.fill + ';--line:' + sp.line + '">' +
      '<div class="head">' +
      '<span class="sp">' + f.sp +
      '<span class="region">（' + (sp.region || '') + '）</span></span>' +
      '<span class="idx">' + (CIRCLED[f.idx] || '') + '</span>' +
      '<span class="spacer"></span>' +
      '<button class="quick" data-quick="1" title="这一种 4 朵一起勾上 / 取消">全选</button>' +
      '<span class="prog">0/4</span>' +
      '</div>' +
      '<div class="fbody">' +
      '<div class="chip"><img src="' + icon(f.name) + '" alt="" draggable="false"></div>' +
      '<div class="cbs">' +
      [0, 1, 2, 3].map(i =>
        '<input type="checkbox" data-i="' + i + '" aria-label="第 ' + (i + 1) + ' 朵 ' + f.name + '"' +
        ' title="第 ' + (i + 1) + ' 朵 ' + f.name + '">').join('') +
      '</div>' +
      '<div class="fname result">' + f.name + '</div>' +
      '</div>' +
      '</article>'
    );
  }

  function buildFinals() {
    if (!grid5El) return;
    grid5El.innerHTML = FINALS.map(finalCellHTML).join('');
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
    FINALS.forEach(f => {
      if (!grid5El) return;
      const el = grid5El.querySelector('[data-fkey="' + f.name + '"]');
      if (!el) return;
      const arr = harvest[f.name] || [false, false, false, false];
      el.querySelectorAll('input[type=checkbox]').forEach(cb => {
        cb.checked = !!arr[+cb.dataset.i];
      });
      paintCell(el, arr);
    });
    paintTotals();
    paintHarvestTotals();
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
    barEl.style.width = (plants / TOTAL_PLANTS * 100).toFixed(1) + '%';
    paintShortfall();
  }

  function countHarvest() {
    let flowers = 0, kinds = 0;
    FINALS.forEach(f => {
      const arr = harvest[f.name];
      if (!arr) return;
      const n = arr.filter(Boolean).length;
      flowers += n;
      if (n === 4) kinds++;
    });
    return { flowers, kinds };
  }

  function paintHarvestTotals() {
    if (!harvestCountEl) return;
    const { flowers, kinds } = countHarvest();
    harvestCountEl.textContent = '已收 ' + flowers + ' / ' + TOTAL_HARVEST + ' 朵 · 收满 ' +
      kinds + ' / ' + FINALS.length + ' 种';
  }

  /* ---------- 还差的花 ---------- */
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
    let anyLeft = false;

    D.species.forEach(sp => {
      const items = [];
      need.forEach((v, name) => {
        if (spOf(name) !== sp.name) return;
        const left = v.need - v.done;
        if (left > 0) {
          anyLeft = true;
          items.push(
            '<span class="item" title="共需 ' + v.need + ' 株，已种 ' + v.done + ' 株">' +
            '<img src="' + icon(name) + '" alt="">' +
            '<span>' + name + '</span><b>×' + left + '</b></span>'
          );
        }
      });
      if (items.length) {
        html +=
          '<div class="sp-block">' +
          '<div class="sp-name">' + sp.name +
          '<span class="region">（' + (sp.region || '') + '）</span></div>' +
          '<div class="sp-items">' + items.join('') + '</div>' +
          '</div>';
      }
    });

    if (!anyLeft) {
      html = '<div class="empty">🎉 192 株全部种上了，48 个组合也都种满了。</div>';
    }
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
      localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, checks: state, harvest: harvest, savedAt: Date.now() }));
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
      // 旧存档没有 harvest 字段，读成空即可，不影响 48 格的进度
      harvest = normalize(obj.harvest || obj.finals || {});
      saveEl.textContent = '已读取上次进度';
      saveEl.classList.add('on');
    } catch (e) {
      storageOK = false;
      saveEl.textContent = '浏览器不允许本地存储，请用「导出存档」备份';
    }
  }

  /* ---------- 交互 ---------- */
  function toggleAll(el, store, k) {
    const arr = store[k] || [false, false, false, false];
    const all = arr.every(Boolean);
    if (all) delete store[k];
    else store[k] = [true, true, true, true];
    const now = store[k] || [false, false, false, false];
    el.querySelectorAll('input[type=checkbox]').forEach(cb => { cb.checked = !!now[+cb.dataset.i]; });
    paintCell(el, now);
    paintTotals();
    paintHarvestTotals();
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
    const el = btn.closest('.cell');
    toggleAll(el, state, el.dataset.key);
  });

  if (grid5El) grid5El.addEventListener('change', e => {
    const cb = e.target.closest('input[type=checkbox]');
    if (!cb) return;
    const el = cb.closest('.cell');
    const k = el.dataset.fkey;
    const arr = harvest[k] || [false, false, false, false];
    arr[+cb.dataset.i] = cb.checked;
    if (arr.some(Boolean)) harvest[k] = arr; else delete harvest[k];
    paintCell(el, arr);
    paintHarvestTotals();
    scheduleSave();
  });

  if (grid5El) grid5El.addEventListener('click', e => {
    const btn = e.target.closest('button.quick');
    if (!btn) return;
    const el = btn.closest('.cell');
    toggleAll(el, harvest, el.dataset.fkey);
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
      checks: state,
      harvest: harvest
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
        const nextH = normalize((obj && (obj.harvest || obj.finals)) || {});
        if (!confirm('导入会覆盖当前进度（种植 ' + countDone().plants + ' 株 → ' +
          Object.keys(next).length + ' 格有勾选；成品 ' + countHarvest().flowers + ' 朵 → ' +
          Object.keys(nextH).length + ' 种有收获）。确定吗？')) return;
        state = next;
        harvest = nextH;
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
    if (!Object.keys(state).length && !Object.keys(harvest).length) return toast('现在本来就是空的');
    if (!confirm('清空所有勾选（种植进度 + 成品收获）？这一步不能撤销，建议先「导出存档」。')) return;
    state = {};
    harvest = {};
    applyState();
    persist(true);
    toast('已清空');
  });

  window.addEventListener('storage', e => {
    if (e.key !== STORE_KEY || !e.newValue) return;
    try {
      const obj = JSON.parse(e.newValue);
      state = normalize(obj.checks || obj);
      harvest = normalize(obj.harvest || obj.finals || {});
      applyState();
      toast('已同步另一个标签页的改动');
    } catch (err) { /* 忽略 */ }
  });

  /* ---------- 启动 ---------- */
  buildGrid();
  buildBoxes();
  buildFinals();
  load();
  applyState();

  // 没有存档时给个引导
  if (!Object.keys(state).length && !Object.keys(harvest).length) {
    saveEl.textContent = '勾选后会自动保存在本机';
  }
})();