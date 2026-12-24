/* ==========================================================================
   FESTA CAL — 전국 지역 축제 캘린더
   데이터: data/festivals.json (빌드 시 data/festivals.data.js 로도 생성) · data/partners.json
   의존성 없는 바닐라 JS
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- 상수 ---------- */
  var CAT_META = {
    '축제': { cls: 'cat-fest', emoji: '🎪' },
    '야간빛축제': { cls: 'cat-night', emoji: '✨' },
    '해맞이': { cls: 'cat-sunrise', emoji: '🌅' },
    '전시': { cls: 'cat-exhibit', emoji: '🖼️' },
    '무료체험': { cls: 'cat-free', emoji: '🎟️' }
  };
  var CAT_ORDER = ['축제', '야간빛축제', '해맞이', '전시', '무료체험'];
  var PROVINCE_ORDER = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기',
    '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  var CAL_MONTHS = ['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05'];
  var DATA_START = '2026-12-01';

  var EVENTS = [];
  var META = {};
  var THEMES = [];
  var PARTNERS = [];
  var PARTNER_META = {};

  var state = {
    q: '',
    month: 'all',
    region: 'all',
    category: 'all',
    themes: [],
    freeOnly: false,
    hideEnded: true,
    sort: 'date',
    view: 'card',
    season: 'all'
  };

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------- 유틸 ---------- */
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function kstTodayIso() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  }
  function kstToday() { return parseISO(kstTodayIso()); }
  function parseISO(d) { return new Date(d + 'T00:00:00+09:00'); }
  function daysUntil(dateStr) {
    if (!dateStr) return null;
    return Math.round((parseISO(dateStr).getTime() - kstToday().getTime()) / 86400000);
  }
  function kstParts(dateStr) {
    var d = parseISO(dateStr);
    var k = new Date(d.getTime() + 9 * 3600 * 1000);
    return { y: k.getUTCFullYear(), m: k.getUTCMonth() + 1, d: k.getUTCDate(), dow: k.getUTCDay() };
  }
  function fmtMD(dateStr) {
    var p = kstParts(dateStr);
    return p.m + '.' + pad2(p.d) + ' (' + DOW[p.dow] + ')';
  }
  function monthLabel(ym) {
    var p = ym.split('-');
    return p[0] + '년 ' + parseInt(p[1], 10) + '월';
  }
  function monthsBetween(start, end) {
    var s = start || end, e = end || start;
    if (!s || !e) return [];
    var y = parseInt(s.slice(0, 4), 10), m = parseInt(s.slice(5, 7), 10);
    var ey = parseInt(e.slice(0, 4), 10), em = parseInt(e.slice(5, 7), 10);
    var out = [], guard = 0;
    while ((y < ey || (y === ey && m <= em)) && guard < 120) {
      out.push(y + '-' + pad2(m));
      m += 1; if (m > 12) { y += 1; m = 1; }
      guard += 1;
    }
    return out;
  }
  function catMeta(cat) { return CAT_META[cat] || { cls: 'cat-fest', emoji: '🎪' }; }
  function themeMeta(id) {
    for (var i = 0; i < THEMES.length; i += 1) if (THEMES[i].id === id) return THEMES[i];
    return { id: id, label: id, emoji: '🏷️' };
  }

  /* ---------- 데이터 로드 ---------- */
  function loadData() {
    if (window.FESTIVALS_DATA && window.FESTIVALS_DATA.events) {
      return Promise.resolve(window.FESTIVALS_DATA);
    }
    return fetch('data/festivals.json').then(function (r) { return r.json(); });
  }
  function loadPartners() {
    if (window.PARTNERS_DATA && window.PARTNERS_DATA.items) {
      PARTNER_META = window.PARTNERS_DATA.meta || {};
      return Promise.resolve(window.PARTNERS_DATA.items);
    }
    return fetch('data/partners.json').then(function (r) { return r.json(); }).then(function (j) {
      PARTNER_META = j.meta || {};
      return j.items;
    }).catch(function () { return []; });
  }

  /* ---------- 상태(URL 해시) ---------- */
  function readHash() {
    var h = location.hash.replace(/^#/, '');
    if (!h || h.indexOf('=') === -1) return;
    var p = new URLSearchParams(h);
    if (p.get('q')) state.q = p.get('q');
    if (p.get('month')) state.month = p.get('month');
    if (p.get('region')) state.region = p.get('region');
    if (p.get('cat')) state.category = p.get('cat');
    if (p.get('theme')) state.themes = p.get('theme').split(',').filter(function (t) { return !!themeMeta(t); });
    if (p.get('free') === '1') state.freeOnly = true;
    if (p.get('ended') === '1') state.hideEnded = false;
    if (p.get('sort')) state.sort = p.get('sort');
    var v = p.get('view');
    if (v === 'list' || v === 'card' || v === 'calendar') state.view = v;
  }
  function writeHash() {
    var p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.month !== 'all') p.set('month', state.month);
    if (state.region !== 'all') p.set('region', state.region);
    if (state.category !== 'all') p.set('cat', state.category);
    if (state.themes.length) p.set('theme', state.themes.join(','));
    if (state.freeOnly) p.set('free', '1');
    if (!state.hideEnded) p.set('ended', '1');
    if (state.sort !== 'date') p.set('sort', state.sort);
    if (state.view !== 'card') p.set('view', state.view);
    var s = p.toString();
    var url = location.pathname + location.search + (s ? '#' + s : '');
    try { history.replaceState(null, '', url); } catch (e) { /* 무시 */ }
  }

  /* ---------- 테마 ---------- */
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem('festacal-theme'); } catch (e) {}
    if (saved === 'light' || saved === 'dark' || saved === 'auto') document.documentElement.setAttribute('data-theme', saved);
    var btn = $('#themeToggle');
    if (btn) btn.addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme') || 'auto';
      var prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
      var resolved = cur === 'auto' ? (prefersLight ? 'light' : 'dark') : cur;
      var next = resolved === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('festacal-theme', next); } catch (e) {}
    });
  }

  /* ---------- 필터 칩 ---------- */
  function buildChips() {
    // 월별 — 해당 월에 진행(기간 겹침) 중인 행사 수
    var monthCount = {};
    CAL_MONTHS.forEach(function (ym) {
      monthCount[ym] = EVENTS.filter(function (e) { return e._months.indexOf(ym) !== -1; }).length;
    });
    var mHtml = '<button type="button" class="chip" data-month="all">전체</button>';
    CAL_MONTHS.forEach(function (ym) {
      if (!monthCount[ym]) return;
      var mm = parseInt(ym.slice(5), 10);
      mHtml += '<button type="button" class="chip" data-month="' + ym + '">' + mm + '월<span class="chip-count">' + monthCount[ym] + '</span></button>';
    });
    $('#monthChips').innerHTML = mHtml;

    // 시·도별
    var regionMap = {};
    EVENTS.forEach(function (e) { regionMap[e.province] = (regionMap[e.province] || 0) + 1; });
    var regions = Object.keys(regionMap).sort(function (a, b) {
      var ia = PROVINCE_ORDER.indexOf(a), ib = PROVINCE_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
    });
    var rHtml = '<button type="button" class="chip" data-region="all">전체</button>';
    regions.forEach(function (k) {
      rHtml += '<button type="button" class="chip" data-region="' + escapeHtml(k) + '">' + escapeHtml(k) +
        '<span class="chip-count">' + regionMap[k] + '</span></button>';
    });
    $('#regionChips').innerHTML = rHtml;

    // 분류
    var cHtml = '<button type="button" class="chip chip-cat" data-cat="all">전체</button>';
    CAT_ORDER.forEach(function (c) {
      var cnt = EVENTS.filter(function (e) { return e.category === c; }).length;
      if (!cnt) return;
      cHtml += '<button type="button" class="chip chip-cat" data-cat="' + c + '">' + catMeta(c).emoji + ' ' + c +
        '<span class="chip-count">' + cnt + '</span></button>';
    });
    $('#categoryChips').innerHTML = cHtml;

    // 테마
    var tHtml = '';
    THEMES.forEach(function (t) {
      var cnt = EVENTS.filter(function (e) { return e.themes.indexOf(t.id) !== -1; }).length;
      tHtml += '<button type="button" class="chip chip-theme" data-theme="' + t.id + '">' + t.emoji + ' ' + escapeHtml(t.label) +
        '<span class="chip-count">' + cnt + '</span></button>';
    });
    $('#themeChips').innerHTML = tHtml;
  }

  function syncChipUI() {
    $$('#monthChips .chip').forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-month') === state.month); });
    $$('#regionChips .chip').forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-region') === state.region); });
    $$('#categoryChips .chip').forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-cat') === state.category); });
    $$('#themeChips .chip').forEach(function (b) { b.classList.toggle('is-active', state.themes.indexOf(b.getAttribute('data-theme')) !== -1); });
    var f = $('#freeOnly'); if (f) f.checked = state.freeOnly;
    var h = $('#hideEnded'); if (h) h.checked = state.hideEnded;
    var sortSel = $('#sortSelect'); if (sortSel) sortSel.value = state.sort;
    $$('.vt-btn').forEach(function (b) {
      var active = b.getAttribute('data-view') === state.view;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    var si = $('#searchInput');
    if (si && si.value !== state.q) si.value = state.q;
    var sc = $('#searchClear');
    if (sc) sc.hidden = !state.q;
  }

  /* ---------- 필터링/정렬 ---------- */
  function matchesQuery(e) {
    if (!state.q) return true;
    var tokens = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!tokens.length) return true;
    return tokens.every(function (t) { return e._search.indexOf(t) !== -1; });
  }
  function isEnded(e) {
    return !!(e.end && e.end < kstTodayIso());
  }
  function getFiltered() {
    return EVENTS.filter(function (e) {
      if (state.hideEnded && isEnded(e)) return false;
      if (state.month !== 'all' && e._months.indexOf(state.month) === -1) return false;
      if (state.region !== 'all' && e.province !== state.region) return false;
      if (state.category !== 'all' && e.category !== state.category) return false;
      if (state.themes.length && !state.themes.some(function (t) { return e.themes.indexOf(t) !== -1; })) return false;
      if (state.freeOnly && !e.isFree) return false;
      return matchesQuery(e);
    }).sort(compareEvents);
  }
  function compareEvents(a, b) {
    if (state.sort === 'name') return a.title.localeCompare(b.title, 'ko');
    if (state.sort === 'deadline') {
      var ae = a.end || '9999-12-31', be = b.end || '9999-12-31';
      if (ae !== be) return ae < be ? -1 : 1;
      return compareStart(a, b);
    }
    return compareStart(a, b);
  }
  function compareStart(a, b) {
    var as = a.start || '9999-12-31', bs = b.start || '9999-12-31';
    if (as !== bs) return as < bs ? -1 : 1;
    var ae = a.end || '9999-12-31', be = b.end || '9999-12-31';
    if (ae !== be) return ae < be ? -1 : 1;
    return a.title.localeCompare(b.title, 'ko');
  }

  /* ---------- 뱃지 ---------- */
  function statusOf(e) {
    var today = kstTodayIso();
    if (e.end && e.end < today) {
      return { code: 'done', label: '종료', cls: 'is-done', note: '기간 종료' };
    }
    if (!e.start) {
      return {
        code: 'now', label: '상시 진행', cls: 'is-now',
        note: e.end ? ('~' + fmtMD(e.end) + '까지') : '상시'
      };
    }
    if (e.start > today) {
      var d = daysUntil(e.start);
      return {
        code: 'upcoming',
        label: d === 0 ? '오늘 개막' : 'D-' + d,
        cls: d <= 14 ? 'is-soon' : '',
        note: d === 0 ? '오늘 개막' : ('개막 D-' + d)
      };
    }
    var left = e.end ? daysUntil(e.end) : null;
    var note;
    if (left === null) note = '진행 중';
    else if (left <= 0) note = '오늘 종료';
    else if (left <= 30) note = '종료 D-' + left;
    else note = '~' + fmtMD(e.end) + '까지';
    return { code: 'now', label: '진행 중', cls: 'is-now', note: note };
  }

  /* ---------- 카드/리스트 렌더 ---------- */
  function tagsHtml(e) {
    var html = e.themes.map(function (t) {
      var tm = themeMeta(t);
      return '<span class="theme-tag">' + tm.emoji + ' ' + escapeHtml(tm.label) + '</span>';
    }).join('');
    html += e.isFree
      ? '<span class="theme-tag free-tag">무료</span>'
      : '<span class="theme-tag paid-tag">요금 확인</span>';
    return html;
  }

  function cardHtml(e) {
    var cm = catMeta(e.category);
    var st = statusOf(e);
    var ended = st.code === 'done' ? ' is-ended' : '';
    return '<article class="fest-card ' + cm.cls + ended + '" data-id="' + escapeHtml(e.id) + '" data-status="' + st.code +
      '" tabindex="0" role="button" aria-label="' + escapeHtml(e.title) + ' 상세 보기">' +
      '<div class="fc-top">' +
        '<span class="fc-cat">' + cm.emoji + ' ' + escapeHtml(e.category) + '</span>' +
        '<span class="fc-status ' + st.cls + '">' + st.label + '</span>' +
      '</div>' +
      '<div class="fc-body">' +
        '<span class="fc-region">' + escapeHtml(e.province) + ' · ' + escapeHtml(e.district) + '</span>' +
        '<h3 class="fc-title">' + escapeHtml(e.title) + '</h3>' +
        '<p class="fc-date">📅 ' + escapeHtml(e.dateText) + '</p>' +
        '<p class="fc-venue" title="' + escapeHtml(e.venue) + '">📍 ' + escapeHtml(e.venue) + '</p>' +
        '<div class="fc-tags">' + tagsHtml(e) + '</div>' +
      '</div>' +
      '<div class="fc-foot">' +
        '<span class="fc-fee" title="' + escapeHtml(e.fee) + '">🎫 ' + escapeHtml(e.fee) + '</span>' +
        '<span class="fc-dday">' + escapeHtml(st.note) + '</span>' +
      '</div>' +
    '</article>';
  }

  function rowHtml(e) {
    var cm = catMeta(e.category);
    var st = statusOf(e);
    var ended = st.code === 'done' ? ' is-ended' : '';
    var dateBlock;
    if (e.start) {
      var p = kstParts(e.start);
      dateBlock = '<div class="fr-date">' +
        '<span class="rd-month">' + p.m + '월</span>' +
        '<span class="rd-day">' + pad2(p.d) + '</span>' +
        '<span class="rd-dow ' + (p.dow === 0 ? 'sun' : p.dow === 6 ? 'sat' : '') + '">' + DOW[p.dow] + '요일</span>' +
        '</div>';
    } else {
      dateBlock = '<div class="fr-date is-tbd">' +
        '<span class="rd-month">기간</span>' +
        '<span class="rd-day">상시</span>' +
        '</div>';
    }
    return '<article class="fest-row ' + cm.cls + ended + '" data-id="' + escapeHtml(e.id) + '" data-status="' + st.code +
      '" tabindex="0" role="button" aria-label="' + escapeHtml(e.title) + ' 상세 보기">' +
      dateBlock +
      '<div class="fr-main">' +
        '<div class="fr-top">' +
          '<span class="cat-badge">' + cm.emoji + ' ' + escapeHtml(e.category) + '</span>' +
          '<span class="region-pill">' + escapeHtml(e.province) + ' ' + escapeHtml(e.district) + '</span>' +
          '<span class="venue-pill">' + escapeHtml(e.venue) + '</span>' +
        '</div>' +
        '<h3 class="fr-title">' + escapeHtml(e.title) + '</h3>' +
        '<div class="fr-meta">' +
          '<span>📅 ' + escapeHtml(e.dateText) + '</span>' +
          '<span>🎫 ' + escapeHtml(e.fee) + '</span>' +
        '</div>' +
        '<div class="fr-tags">' + tagsHtml(e) + '</div>' +
      '</div>' +
      '<div class="fr-side">' +
        '<span class="dday-badge ' + st.cls + '">' + st.label + ' · ' + escapeHtml(st.note) + '</span>' +
        '<button type="button" class="btn btn-ghost" data-detail="' + escapeHtml(e.id) + '">상세 보기</button>' +
      '</div>' +
    '</article>';
  }

  function groupKey(e) {
    if (!e.start) return 'tbd';
    if (e.start < DATA_START) return 'prior';
    return e.start.slice(0, 7);
  }
  function groupOrderKey(k) {
    if (k === 'prior') return '0000-00';
    if (k === 'tbd') return '9999-99';
    return k;
  }

  function renderCollection(events) {
    var groups = {}, order = [];
    events.forEach(function (e) {
      var k = groupKey(e);
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(e);
    });
    order.sort(function (a, b) { return groupOrderKey(a) < groupOrderKey(b) ? -1 : groupOrderKey(a) > groupOrderKey(b) ? 1 : 0; });

    var html = '';
    order.forEach(function (k) {
      var list = groups[k];
      var title, sub;
      if (k === 'prior') {
        title = '이미 진행 중 · 2026년 12월 이전 개막';
        sub = list.length + '개 행사';
      } else if (k === 'tbd') {
        title = '상시 · 기간 안내';
        sub = list.length + '개 행사';
      } else {
        title = monthLabel(k);
        var openCnt = list.filter(function (e) { return statusOf(e).code === 'now'; }).length;
        sub = list.length + '개 행사' + (openCnt ? ' · 진행 중 ' + openCnt : '');
      }
      var body = state.view === 'list'
        ? '<div class="month-rows">' + list.map(rowHtml).join('') + '</div>'
        : '<div class="month-grid">' + list.map(cardHtml).join('') + '</div>';
      html += '<section class="month-block" data-month="' + k + '">' +
        '<div class="month-head"><h2>' + title + '</h2><span class="month-sub">' + sub + '</span><span class="month-line"></span></div>' +
        body + '</section>';
    });
    if (state.view === 'list') {
      $('#listView').innerHTML = html;
    } else {
      $('#cardView').innerHTML = html;
    }
  }

  /* ---------- 캘린더 뷰 ---------- */
  function shortTitle(t) {
    return t.replace(/^2026\s*/, '').replace(/^2027\s*/, '').replace(/^제\d+회\s*/, '').replace(/\s*\(.*\)$/, '');
  }

  function renderCalendar(events) {
    var todayIso = kstTodayIso();
    var html = '';

    // 1) 월간 분포 요약
    var dist = CAL_MONTHS.map(function (ym) {
      var n = events.filter(function (e) { return e._months.indexOf(ym) !== -1; }).length;
      return { ym: ym, n: n };
    }).filter(function (d) { return d.n > 0; });
    var maxN = dist.reduce(function (a, d) { return Math.max(a, d.n); }, 0) || 1;
    var bars = dist.map(function (d) {
      var mm = parseInt(d.ym.slice(5), 10);
      return '<button type="button" class="dist-row' + (state.month === d.ym ? ' is-active' : '') + '" data-dist-month="' + d.ym + '" aria-label="' +
        monthLabel(d.ym) + ' ' + d.n + '개 행사로 거르기">' +
        '<span class="dist-label">' + d.ym.slice(0, 4) + '.' + pad2(mm) + '</span>' +
        '<span class="dist-track"><span class="dist-bar" style="width:' + Math.max(4, Math.round(d.n / maxN * 100)) + '%"></span></span>' +
        '<span class="dist-count">' + d.n + '개</span>' +
        '</button>';
    }).join('');
    html += '<section class="cal-summary" aria-label="월간 분포 요약">' +
      '<div class="cal-summary-head"><h2>월간 분포 요약</h2><span>그 달에 진행 중(기간 겹침)인 행사 수 · 막대를 누르면 그 달로 필터</span></div>' +
      '<div class="dist-list">' + (bars || '<p class="cal-ongoing-label">표시할 월별 분포가 없습니다.</p>') + '</div>' +
      '</section>';

    // 2) 이 달에 개막하는 행사 그룹
    var startByMonth = {};
    events.forEach(function (e) {
      if (e.start && e.start >= DATA_START) {
        var k = e.start.slice(0, 7);
        if (!startByMonth[k]) startByMonth[k] = {};
        var d = parseInt(e.start.slice(8), 10);
        if (!startByMonth[k][d]) startByMonth[k][d] = [];
        startByMonth[k][d].push(e);
      }
    });

    var gridMonths;
    if (state.month !== 'all') {
      gridMonths = [state.month];
    } else {
      gridMonths = Object.keys(startByMonth).sort();
    }

    gridMonths.forEach(function (ym) {
      var y = parseInt(ym.slice(0, 4), 10), m = parseInt(ym.slice(5), 10);
      var evs = startByMonth[ym] || {};
      var startCount = Object.keys(evs).reduce(function (a, d) { return a + evs[d].length; }, 0);
      var activeCount = events.filter(function (e) { return e._months.indexOf(ym) !== -1; }).length;
      var firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
      var daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
      var cells = '';
      DOW.forEach(function (w, i) {
        cells += '<div class="cal-dow' + (i === 0 ? ' sun' : i === 6 ? ' sat' : '') + '">' + w + '</div>';
      });
      for (var i = 0; i < firstDow; i += 1) cells += '<div class="cal-cell is-empty" aria-hidden="true"></div>';
      for (var d = 1; d <= daysInMonth; d += 1) {
        var iso = ym + '-' + pad2(d);
        var dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
        var isToday = iso === todayIso;
        var dayEvs = evs[d] || [];
        cells += '<div class="cal-cell' + (isToday ? ' is-today' : '') + '" data-date="' + iso + '">' +
          '<span class="cal-day-num' + (dow === 0 ? ' sun' : dow === 6 ? ' sat' : '') + '">' + d + (isToday ? ' · 오늘' : '') + '</span>';
        dayEvs.forEach(function (e, idx) {
          var extra = idx >= 4 ? ' is-extra' : '';
          cells += '<button type="button" class="cal-event ' + catMeta(e.category).cls + extra + '" data-id="' + escapeHtml(e.id) +
            '" title="' + escapeHtml(e.title) + '">' + escapeHtml(shortTitle(e.title)) + '</button>';
        });
        if (dayEvs.length > 4) {
          cells += '<button type="button" class="cal-more" data-more="' + iso + '" data-extra="' + (dayEvs.length - 4) + '">＋' + (dayEvs.length - 4) + '개 더</button>';
        }
        cells += '</div>';
      }
      // 이 달에 이어서 진행 중(이전 달 개막)인 행사
      var ongoing = events.filter(function (e) { return e._months.indexOf(ym) !== -1 && !(e.start && e.start.slice(0, 7) === ym && e.start >= DATA_START); });
      var ongoingHtml = '';
      if (ongoing.length) {
        var shown = ongoing.slice(0, 6).map(function (e) {
          return '<button type="button" class="cal-tbd-item cal-event-item ' + catMeta(e.category).cls + '" data-id="' + escapeHtml(e.id) + '">' + escapeHtml(shortTitle(e.title)) + '</button>';
        }).join('');
        var restBtn = ongoing.length > 6
          ? '<button type="button" class="cal-tbd-item cal-show-all" data-month-more="' + ym + '">＋' + (ongoing.length - 6) + '개 더 — 카드로 보기</button>'
          : '';
        ongoingHtml = '<div class="cal-ongoing"><span class="cal-ongoing-label">이 달에 이어서 진행 중 ' + ongoing.length + '개</span>' + shown + restBtn + '</div>';
      }
      html += '<section class="cal-month" data-month="' + ym + '">' +
        '<div class="cal-month-head"><h2>' + monthLabel(ym) + '</h2><span>이 달 개막 ' + startCount + '개 · 진행 중 ' + activeCount + '개</span></div>' +
        '<div class="cal-scroll"><div class="cal-grid">' + cells + '</div></div>' +
        ongoingHtml +
        '</section>';
    });

    // 시작일 없는 상시 행사
    var tbd = events.filter(function (e) { return !e.start; });
    if (tbd.length) {
      html += '<section class="cal-month"><div class="cal-month-head"><h2>상시 · 기간 안내</h2><span>' + tbd.length + '개 행사</span></div>' +
        '<div class="cal-ongoing">' + tbd.map(function (e) {
          return '<button type="button" class="cal-tbd-item cal-event-item ' + catMeta(e.category).cls + '" data-id="' + escapeHtml(e.id) + '">' + escapeHtml(shortTitle(e.title)) + '</button>';
        }).join('') + '</div></section>';
    }

    if (!gridMonths.length && state.month !== 'all') {
      html += '<section class="cal-month"><div class="cal-month-head"><h2>' + monthLabel(state.month) + '</h2><span>이 달에 개막하는 행사가 없습니다 · 이어서 진행 중인 행사는 카드·리스트 뷰에서 확인하세요</span></div></section>';
    }

    html += '<div class="cal-legend">' +
      CAT_ORDER.map(function (c) {
        var color = { '축제': 'var(--c-fest)', '야간빛축제': 'var(--c-night)', '해맞이': 'var(--c-sunrise)', '전시': 'var(--c-exhibit)', '무료체험': 'var(--c-free)' }[c];
        return '<span><i class="legend-dot" style="background:' + color + '"></i>' + c + '</span>';
      }).join('') +
      '<span>행사명을 누르면 상세 정보가 열립니다 · 날짜 칸에는 그 날 개막하는 행사만 표시</span></div>';

    $('#calendarView').innerHTML = html;
  }

  /* ---------- 결과 요약 ---------- */
  function renderResultsInfo(events) {
    var tags = [];
    if (state.q) tags.push('검색 "' + state.q + '"');
    if (state.month !== 'all') tags.push('월: ' + monthLabel(state.month));
    if (state.region !== 'all') tags.push('시·도: ' + state.region);
    if (state.category !== 'all') tags.push('분류: ' + state.category);
    if (state.themes.length) tags.push('테마: ' + state.themes.map(function (t) { return themeMeta(t).label; }).join(', '));
    if (state.freeOnly) tags.push('무료만');
    if (!state.hideEnded) tags.push('종료 포함');
    var hidden = state.hideEnded ? EVENTS.filter(function (e) { return isEnded(e) && events.indexOf(e) === -1; }).length : 0;
    var html = '<strong>' + events.length + '</strong>개 축제·행사';
    if (hidden) html += '<span style="opacity:.8">· 종료된 행사 ' + hidden + '개 숨김</span>';
    tags.forEach(function (t) { html += '<span class="active-tag">' + escapeHtml(t) + '</span>'; });
    $('#resultsInfo').innerHTML = html;
  }

  /* ---------- 파트너(준비물) ---------- */
  function partnerCardHtml(item) {
    var hasUrl = !!item.url;
    var btn = hasUrl
      ? '<a class="btn btn-primary partner-btn" href="' + escapeHtml(item.url) + '" target="_blank" rel="nofollow sponsored noopener noreferrer">' + escapeHtml(item.cta) + ' ↗</a>'
      : '<span class="btn partner-btn is-pending" aria-disabled="true" title="data/partners.json 의 url 에 쿠팡 파트너스 링크를 넣으면 활성화됩니다">파트너스 링크 준비 중</span>';
    var tags = item.tags.map(function (t) { return '<span class="mini-tag">' + escapeHtml(t) + '</span>'; }).join('');
    return '<article class="partner-card" data-id="' + escapeHtml(item.id) + '">' +
      '<span class="partner-emoji" aria-hidden="true">' + escapeHtml(item.emoji) + '</span>' +
      '<h3 class="partner-title">' + escapeHtml(item.title) + '</h3>' +
      '<p class="partner-desc">' + escapeHtml(item.desc) + '</p>' +
      '<div class="partner-tags">' + tags + '</div>' +
      btn +
      '</article>';
  }
  function renderPartners() {
    var items = PARTNERS.filter(function (it) {
      if (state.season === 'all') return true;
      return it.tags.indexOf(state.season) !== -1;
    });
    $('#partnerGrid').innerHTML = items.map(partnerCardHtml).join('');
    if (PARTNER_META.disclosure) $('#partnerDisclosure').textContent = PARTNER_META.disclosure;
  }

  /* ---------- 히어로 통계 ---------- */
  function renderHeroStats() {
    var today = kstTodayIso();
    var now = EVENTS.filter(function (e) {
      return (!e.start || e.start <= today) && (!e.end || e.end >= today);
    }).length;
    var curYm = today.slice(0, 7);
    var monthStarts = EVENTS.filter(function (e) { return e.start && e.start.slice(0, 7) === curYm; }).length;
    var free = EVENTS.filter(function (e) { return e.isFree; }).length;
    $('#statTotal').textContent = EVENTS.length;
    $('#statNow').textContent = now;
    $('#statMonth').textContent = monthStarts;
    $('#statMonthLabel').textContent = monthLabel(curYm) + ' 개막';
    $('#statFree').textContent = free;
    if (META.updated_at) {
      $('#updatedAt').textContent = META.updated_at;
      var fu = $('#footerUpdated'); if (fu) fu.textContent = META.updated_at;
    }
  }

  /* ---------- 상세 다이얼로그 ---------- */
  function gearItemsFor(e) {
    var scored = PARTNERS.map(function (it) {
      var score = 0;
      it.tags.forEach(function (t) {
        if (t === e.category) score += 3;
        if (t === e.place) score += 2;
        if (t === '야외' && /바깥|야외/.test(e.place)) score += 1;
      });
      return { it: it, score: score };
    }).filter(function (x) { return x.score > 0; }).sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, 3).map(function (x) { return x.it; });
  }

  function openDialog(id) {
    var e = EVENTS.filter(function (x) { return x.id === id; })[0];
    if (!e) return;
    var dlg = $('#festDialog');
    var cm = catMeta(e.category);
    var st = statusOf(e);
    var themesHtml = e.themes.map(function (t) {
      var tm = themeMeta(t);
      return '<span class="theme-tag">' + tm.emoji + ' ' + escapeHtml(tm.label) + '</span>';
    }).join('');
    var gears = gearItemsFor(e);
    var gearHtml = gears.map(function (it) {
      var link = it.url
        ? '<a class="dlg-gear-link" href="' + escapeHtml(it.url) + '" target="_blank" rel="nofollow sponsored noopener noreferrer">쿠팡 보기 ↗</a>'
        : '<span class="dlg-gear-link is-pending">준비 중</span>';
      return '<div class="dlg-gear"><span class="dlg-gear-emoji" aria-hidden="true">' + escapeHtml(it.emoji) + '</span>' +
        '<div class="dlg-gear-info"><strong>' + escapeHtml(it.title) + '</strong><small>' + escapeHtml(it.desc) + '</small></div>' + link + '</div>';
    }).join('');
    var mapQ = encodeURIComponent(e.mapsQuery || e.venue || e.title);
    var naverUrl = 'https://map.naver.com/p/search/' + mapQ;
    var kakaoUrl = 'https://map.kakao.com/?q=' + mapQ;

    $('#dialogContent').innerHTML =
      '<div class="dlg-eyebrow">' +
        '<span class="cat-badge ' + cm.cls + '">' + cm.emoji + ' ' + escapeHtml(e.category) + '</span>' +
        '<span class="region-pill">' + escapeHtml(e.province) + ' · ' + escapeHtml(e.district) + '</span>' +
        (e.place ? '<span class="region-pill">' + escapeHtml(e.place) + '</span>' : '') +
        '<span class="fc-status ' + st.cls + '">' + st.label + '</span>' +
      '</div>' +
      '<h2 class="dlg-title" id="dlgTitle">' + escapeHtml(e.title) + '</h2>' +
      '<p class="dlg-date">📅 ' + escapeHtml(e.dateText || ((e.start || '상시') + ' ~ ' + (e.end || ''))) + '</p>' +
      '<div class="dlg-themes">' + themesHtml + (e.isFree ? '<span class="theme-tag free-tag">무료</span>' : '') + '</div>' +
      '<dl class="dlg-facts">' +
        '<div class="dlg-fact"><dt>장소</dt><dd>' + escapeHtml(e.venue) + '</dd></div>' +
        '<div class="dlg-fact"><dt>입장료</dt><dd>' + escapeHtml(e.fee) + '</dd></div>' +
        '<div class="dlg-fact wide"><dt>주소</dt><dd>' + escapeHtml(e.addr) + '</dd></div>' +
      '</dl>' +
      (e.desc ? '<p class="dlg-desc">' + escapeHtml(e.desc) + '</p>' : '') +
      '<div class="dlg-actions">' +
        '<a class="btn btn-primary" href="' + escapeHtml(e.sourceUrl) + '" target="_blank" rel="noopener noreferrer">공식 안내 보기 ↗</a>' +
        '<a class="btn btn-ghost" href="' + naverUrl + '" target="_blank" rel="noopener noreferrer">네이버 지도 ↗</a>' +
        '<a class="btn btn-ghost" href="' + kakaoUrl + '" target="_blank" rel="noopener noreferrer">카카오맵 ↗</a>' +
        '<button type="button" class="btn btn-ghost" id="dlgCopy">정보 복사</button>' +
      '</div>' +
      (gears.length ? '<h3 class="dlg-gear-title">이 축제 추천 준비물</h3><p class="dlg-gear-sub">' + escapeHtml(e.category) + ' · ' + escapeHtml(e.place || '야외') + ' 기준 · 쿠팡 파트너스 링크</p><div class="dlg-gear-list">' + gearHtml + '</div>' : '') +
      '<p class="dlg-gear-sub" style="margin-top:14px">출처: ' + escapeHtml(e.sourceName) + ' · 확인일 ' + escapeHtml(e.verifiedAt || META.updated_at || '') +
      ' · 일정·요금은 주최 측 사정으로 바뀔 수 있으니 방문 전 공식 안내를 다시 확인하세요.</p>';

    var copyBtn = $('#dlgCopy');
    if (copyBtn) copyBtn.addEventListener('click', function () {
      var txt = e.title + ' / ' + (e.dateText || '') + ' / ' + e.venue + ' / ' + e.addr + ' / 입장료: ' + e.fee + ' / ' + e.sourceUrl;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          copyBtn.textContent = '복사됨 ✓';
          setTimeout(function () { copyBtn.textContent = '정보 복사'; }, 1600);
        });
      }
    });

    if (typeof dlg.showModal === 'function') dlg.showModal();
    else dlg.setAttribute('open', '');
  }

  function bindDialog() {
    var dlg = $('#festDialog');
    if (!dlg) return;
    $('#dialogClose').addEventListener('click', function () { dlg.close ? dlg.close() : dlg.removeAttribute('open'); });
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  }

  /* ---------- 렌더 전체 ---------- */
  function render() {
    var events = getFiltered();
    syncChipUI();
    renderResultsInfo(events);
    var cardEl = $('#cardView'), listEl = $('#listView'), calEl = $('#calendarView'), emptyEl = $('#emptyState');
    if (!events.length) {
      cardEl.innerHTML = ''; listEl.innerHTML = ''; calEl.innerHTML = '';
      cardEl.hidden = true; listEl.hidden = true; calEl.hidden = true; emptyEl.hidden = false;
      writeHash();
      return;
    }
    emptyEl.hidden = true;
    if (state.view === 'calendar') {
      cardEl.hidden = true; listEl.hidden = true; calEl.hidden = false;
      renderCalendar(events);
    } else if (state.view === 'list') {
      cardEl.hidden = true; calEl.hidden = true; listEl.hidden = false;
      renderCollection(events);
    } else {
      listEl.hidden = true; calEl.hidden = true; cardEl.hidden = false;
      renderCollection(events);
    }
    writeHash();
  }

  /* ---------- 이벤트 ---------- */
  function bindEvents() {
    var si = $('#searchInput'), timer = null;
    si.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { state.q = si.value.trim(); render(); }, 120);
    });
    $('#searchClear').addEventListener('click', function () { si.value = ''; state.q = ''; render(); si.focus(); });

    $('#monthChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-month]'); if (!b) return;
      state.month = b.getAttribute('data-month'); render();
    });
    $('#regionChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-region]'); if (!b) return;
      state.region = b.getAttribute('data-region'); render();
    });
    $('#categoryChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]'); if (!b) return;
      var c = b.getAttribute('data-cat');
      state.category = (c === state.category) ? 'all' : c;
      if (c === 'all') state.category = 'all';
      render();
    });
    $('#themeChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-theme]'); if (!b) return;
      var t = b.getAttribute('data-theme');
      var i = state.themes.indexOf(t);
      if (i === -1) state.themes.push(t); else state.themes.splice(i, 1);
      state.themes.sort(function (a, b2) {
        var ia = THEMES.map(function (x) { return x.id; }).indexOf(a);
        var ib = THEMES.map(function (x) { return x.id; }).indexOf(b2);
        return ia - ib;
      });
      render();
    });

    $('#freeOnly').addEventListener('change', function (e) { state.freeOnly = e.target.checked; render(); });
    $('#hideEnded').addEventListener('change', function (e) { state.hideEnded = e.target.checked; render(); });
    $('#sortSelect').addEventListener('change', function (e) { state.sort = e.target.value; render(); });

    function resetFilters() {
      state.q = ''; state.month = 'all'; state.region = 'all'; state.category = 'all';
      state.themes = []; state.freeOnly = false; state.hideEnded = true; state.sort = 'date';
      si.value = '';
      render();
    }
    $('#resetFilters').addEventListener('click', resetFilters);
    $('#emptyReset').addEventListener('click', resetFilters);

    $$('.vt-btn').forEach(function (b) {
      b.addEventListener('click', function () { state.view = b.getAttribute('data-view'); render(); });
    });

    function bindCollectionClick(el) {
      el.addEventListener('click', function (e) {
        if (e.target.closest('a')) return;
        var card = e.target.closest('.fest-card, .fest-row'); if (!card) return;
        openDialog(card.getAttribute('data-id'));
      });
      el.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var card = e.target.closest('.fest-card, .fest-row'); if (!card || e.target.closest('a,button')) return;
        e.preventDefault(); openDialog(card.getAttribute('data-id'));
      });
    }
    bindCollectionClick($('#cardView'));
    bindCollectionClick($('#listView'));

    $('#calendarView').addEventListener('click', function (e) {
      var more = e.target.closest('[data-more]');
      if (more) {
        var cell = more.closest('.cal-cell');
        if (cell) {
          var open = cell.classList.toggle('is-open');
          more.textContent = open ? '접기' : ('＋' + more.getAttribute('data-extra') + '개 더');
        }
        return;
      }
      var dist = e.target.closest('[data-dist-month]');
      if (dist) {
        var ym = dist.getAttribute('data-dist-month');
        state.month = (state.month === ym) ? 'all' : ym;
        render();
        return;
      }
      var showAll = e.target.closest('[data-month-more]');
      if (showAll) {
        state.month = showAll.getAttribute('data-month-more');
        state.view = 'card';
        render();
        return;
      }
      var b = e.target.closest('[data-id]');
      if (!b) return;
      openDialog(b.getAttribute('data-id'));
    });

    $$('.season-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        state.season = b.getAttribute('data-season');
        $$('.season-btn').forEach(function (x) { x.classList.toggle('is-active', x === b); });
        renderPartners();
      });
    });

    window.addEventListener('hashchange', function () {
      var old = JSON.stringify(state);
      readHash();
      if (JSON.stringify(state) !== old) render();
    });
  }

  /* ---------- 시작 ---------- */
  function init() {
    initTheme();
    readHash();
    Promise.all([loadData(), loadPartners()]).then(function (res) {
      var data = res[0], partners = res[1];
      META = data.meta || {};
      THEMES = data.themes || [];
      EVENTS = (data.events || []).map(function (e) {
        var c = Object.assign({}, e);
        c._months = monthsBetween(c.start, c.end);
        var tm = c.themes.map(function (t) { return themeMeta(t).label; }).join(' ');
        c._search = [c.title, c.province, c.district, c.category, c.venue, c.addr, c.desc, c.dateText, c.fee, c.place, tm]
          .join(' ').toLowerCase();
        return c;
      });
      PARTNERS = partners || [];
      buildChips();
      bindEvents();
      bindDialog();
      renderHeroStats();
      renderPartners();
      if (state.view !== 'list' && state.view !== 'card' && state.view !== 'calendar') state.view = 'card';
      render();
    }).catch(function (err) {
      console.error('[FESTA CAL] 데이터를 불러오지 못했습니다.', err);
      var el = $('#cardView');
      if (el) el.innerHTML = '<div class="empty-state"><div class="empty-emoji">⚠️</div><h3>축제 데이터를 불러오지 못했습니다</h3><p>사이트를 HTTP 서버(예: <code>python3 -m http.server</code>)로 열었는지 확인해 주세요.</p></div>';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
