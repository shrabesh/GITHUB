/* PocketLedger — Offline-First Mobile Income & Expense Tracker */
(function () {
  'use strict';

  const STORAGE_KEY = 'pocketledger_state_v1';

  const CURRENCIES = {
    NPR: { symbol: 'Rs.', locale: 'en-IN', decimals: 2 },
    USD: { symbol: '$', locale: 'en-US', decimals: 2 },
    INR: { symbol: '₹', locale: 'en-IN', decimals: 2 },
    EUR: { symbol: '€', locale: 'de-DE', decimals: 2 },
    GBP: { symbol: '£', locale: 'en-GB', decimals: 2 },
    JPY: { symbol: '¥', locale: 'ja-JP', decimals: 0 }
  };

  const DEFAULT_CATEGORIES = [
    // Expense categories
    { id: 'food', name: 'Food & Dining', type: 'expense', color: '#C84B31', icon: 'utensils' },
    { id: 'groceries', name: 'Groceries', type: 'expense', color: '#D97706', icon: 'cart' },
    { id: 'transport', name: 'Transport', type: 'expense', color: '#2B6CB0', icon: 'car' },
    { id: 'bills', name: 'Bills & Rent', type: 'expense', color: '#5A6772', icon: 'home' },
    { id: 'shopping', name: 'Shopping', type: 'expense', color: '#B45309', icon: 'bag' },
    { id: 'health', name: 'Health', type: 'expense', color: '#0F766E', icon: 'heart' },
    { id: 'entertainment', name: 'Leisure', type: 'expense', color: '#9D4EDD', icon: 'spark' },
    { id: 'other_exp', name: 'Other', type: 'expense', color: '#64748B', icon: 'tag' },
    // Income categories
    { id: 'salary', name: 'Salary', type: 'income', color: '#0D7A5F', icon: 'briefcase' },
    { id: 'freelance', name: 'Freelance', type: 'income', color: '#0284C7', icon: 'laptop' },
    { id: 'business', name: 'Business', type: 'income', color: '#15803D', icon: 'store' },
    { id: 'gift', name: 'Gift & Bonus', type: 'income', color: '#CA8A04', icon: 'gift' },
    { id: 'investment', name: 'Returns', type: 'income', color: '#0F766E', icon: 'trend' },
    { id: 'other_inc', name: 'Other', type: 'income', color: '#64748B', icon: 'tag' }
  ];

  const PALETTE = ['#0D7A5F', '#C84B31', '#2B6CB0', '#D97706', '#0F766E', '#5A6772', '#B45309', '#15803D', '#0284C7', '#64748B'];

  const ICONS = {
    utensils: '<path d="M4 3v7a2 2 0 0 0 4 0V3M6 3v18M18 3c-2.2 0-3 2-3 5v4h3v9"/>',
    cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M3 4h2l2.4 11h11l2-8H6.5"/>',
    car: '<path d="M5 16l1.5-6h11L19 16"/><rect x="3" y="13" width="18" height="5" rx="2"/><circle cx="7" cy="18" r="1.2"/><circle cx="17" cy="18" r="1.2"/>',
    home: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 10v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9"/>',
    bag: '<path d="M6 8h12l1 12H5L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
    spark: '<path d="M12 3l2.2 6.2L20 11l-5.8 2L12 20l-2.2-7L4 11l5.8-1.8L12 3z"/>',
    tag: '<path d="M20 12l-8 8-9-9V3h8l9 9z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    laptop: '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2 19h20"/>',
    store: '<path d="M4 9l1-5h14l1 5"/><path d="M4 9v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9"/><path d="M9 20v-6h6v6"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8C10 8 8 6.5 8 5s2-2 4 3c2-5 4-4.5 4-3s-2 3-4 3z"/>',
    trend: '<polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/>'
  };

  function iconSvg(iconKey, size = 18) {
    const path = ICONS[iconKey] || ICONS.tag;
    return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  }

  /* Safe recursive-descent math expression evaluator (no eval/Function) */
  function safeEvaluate(raw) {
    if (typeof raw !== 'string') return null;
    const expr = raw
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/−/g, '-')
      .replace(/,/g, '')
      .replace(/\s+/g, '');

    if (!expr) return null;
    if (!/^[0-9+\-*/().]+$/.test(expr)) return null;

    let pos = 0;

    function parseExpr() {
      let left = parseTerm();
      while (pos < expr.length && (expr[pos] === '+' || expr[pos] === '-')) {
        const op = expr[pos++];
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parseFactor();
      while (pos < expr.length && (expr[pos] === '*' || expr[pos] === '/')) {
        const op = expr[pos++];
        const right = parseFactor();
        if (op === '/') {
          if (right === 0) throw new Error('Division by zero');
          left = left / right;
        } else {
          left = left * right;
        }
      }
      return left;
    }

    function parseFactor() {
      if (expr[pos] === '+') {
        pos++;
        return parseFactor();
      }
      if (expr[pos] === '-') {
        pos++;
        return -parseFactor();
      }
      if (expr[pos] === '(') {
        pos++;
        const val = parseExpr();
        if (expr[pos] !== ')') throw new Error('Unmatched parenthesis');
        pos++;
        return val;
      }
      const start = pos;
      let dotCount = 0;
      while (pos < expr.length && (/[0-9]/.test(expr[pos]) || expr[pos] === '.')) {
        if (expr[pos] === '.') {
          dotCount++;
          if (dotCount > 1) throw new Error('Invalid number');
        }
        pos++;
      }
      if (start === pos) throw new Error('Expected number');
      const num = Number(expr.slice(start, pos));
      if (!Number.isFinite(num)) throw new Error('Invalid number');
      return num;
    }

    try {
      const value = parseExpr();
      if (pos !== expr.length || !Number.isFinite(value)) return null;
      return Math.round(value * 100) / 100;
    } catch {
      return null;
    }
  }

  function hasOperator(str) {
    return /[+\-*/×÷−()]/.test((str || '').trim().replace(/^-/, ''));
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function toMonthKey(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
  }

  function toIsoDate(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function monthLabel(year, monthIndex) {
    return new Date(year, monthIndex, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  function shortMonthLabel(year, monthIndex) {
    return new Date(year, monthIndex, 1).toLocaleDateString('en-US', { month: 'short' });
  }

  function generateId() {
    return 'rec_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function buildSampleRecords() {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const day = (offsetMonth, d) => {
      const dt = new Date(y, m + offsetMonth, 1);
      const maxD = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
      const clamped = Math.min(d, maxD, offsetMonth === 0 ? Math.max(1, now.getDate()) : maxD);
      return toIsoDate(new Date(dt.getFullYear(), dt.getMonth(), clamped));
    };

    return [
      { id: generateId(), type: 'income', amount: 65000, title: 'Monthly Salary', category: 'salary', date: day(0, 1), payment: 'Bank Transfer', note: 'Net deposit' },
      { id: generateId(), type: 'income', amount: 14500, title: 'UI Design Freelance', category: 'freelance', date: day(0, 11), payment: 'Digital Wallet', note: 'Mobile landing page' },
      { id: generateId(), type: 'expense', amount: 18000, title: 'Apartment Rent', category: 'bills', date: day(0, 2), payment: 'Bank Transfer', note: 'December rent' },
      { id: generateId(), type: 'expense', amount: 4250, title: 'Weekly Groceries', category: 'groceries', date: day(0, 5), payment: 'Cash', note: 'Produce & staples' },
      { id: generateId(), type: 'expense', amount: 1650, title: 'Electricity & Fiber', category: 'bills', date: day(0, 7), payment: 'Digital Wallet', note: 'Monthly utilities' },
      { id: generateId(), type: 'expense', amount: 980, title: 'Lunch with Friends', category: 'food', date: day(0, 9), payment: 'Digital Wallet', note: 'Cafe meal' },
      { id: generateId(), type: 'expense', amount: 2100, title: 'Fuel & Commute', category: 'transport', date: day(0, 14), payment: 'Cash', note: 'Petrol refill' },
      { id: generateId(), type: 'expense', amount: 3400, title: 'Winter Jacket', category: 'shopping', date: day(0, 18), payment: 'Card', note: 'Local store' },
      { id: generateId(), type: 'expense', amount: 750, title: 'Pharmacy', category: 'health', date: day(0, 21), payment: 'Cash', note: 'Vitamins' },
      // Previous month
      { id: generateId(), type: 'income', amount: 65000, title: 'Monthly Salary', category: 'salary', date: day(-1, 1), payment: 'Bank Transfer', note: '' },
      { id: generateId(), type: 'income', amount: 9000, title: 'Consultation Fee', category: 'freelance', date: day(-1, 16), payment: 'Bank Transfer', note: '' },
      { id: generateId(), type: 'expense', amount: 18000, title: 'Apartment Rent', category: 'bills', date: day(-1, 2), payment: 'Bank Transfer', note: '' },
      { id: generateId(), type: 'expense', amount: 11200, title: 'Groceries & Dining', category: 'groceries', date: day(-1, 10), payment: 'Digital Wallet', note: '' },
      { id: generateId(), type: 'expense', amount: 6800, title: 'Family Shopping', category: 'shopping', date: day(-1, 20), payment: 'Card', note: '' },
      { id: generateId(), type: 'expense', amount: 2450, title: 'Fuel & Transit', category: 'transport', date: day(-1, 24), payment: 'Cash', note: '' },
      // Two months ago
      { id: generateId(), type: 'income', amount: 62000, title: 'Monthly Salary', category: 'salary', date: day(-2, 1), payment: 'Bank Transfer', note: '' },
      { id: generateId(), type: 'expense', amount: 18000, title: 'Apartment Rent', category: 'bills', date: day(-2, 2), payment: 'Bank Transfer', note: '' },
      { id: generateId(), type: 'expense', amount: 14600, title: 'Festival & Travel', category: 'entertainment', date: day(-2, 15), payment: 'Cash', note: '' },
      { id: generateId(), type: 'expense', amount: 8200, title: 'Groceries', category: 'groceries', date: day(-2, 19), payment: 'Cash', note: '' },
      // Three months ago
      { id: generateId(), type: 'income', amount: 62000, title: 'Monthly Salary', category: 'salary', date: day(-3, 1), payment: 'Bank Transfer', note: '' },
      { id: generateId(), type: 'income', amount: 12000, title: 'Bonus Payout', category: 'gift', date: day(-3, 18), payment: 'Bank Transfer', note: '' },
      { id: generateId(), type: 'expense', amount: 18000, title: 'Apartment Rent', category: 'bills', date: day(-3, 2), payment: 'Bank Transfer', note: '' },
      { id: generateId(), type: 'expense', amount: 9400, title: 'Food & Household', category: 'food', date: day(-3, 12), payment: 'Digital Wallet', note: '' }
    ];
  }

  function defaultState() {
    return {
      records: buildSampleRecords(),
      customCategories: [],
      currency: 'NPR',
      monthlyBudget: 50000,
      theme: 'light'
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = defaultState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
        return fresh;
      }
      const parsed = JSON.parse(raw);
      return {
        records: Array.isArray(parsed.records) ? parsed.records : [],
        customCategories: Array.isArray(parsed.customCategories) ? parsed.customCategories : [],
        currency: CURRENCIES[parsed.currency] ? parsed.currency : 'NPR',
        monthlyBudget: typeof parsed.monthlyBudget === 'number' && parsed.monthlyBudget >= 0 ? parsed.monthlyBudget : 50000,
        theme: ['light', 'dark', 'system'].includes(parsed.theme) ? parsed.theme : 'light'
      };
    } catch {
      return defaultState();
    }
  }

  let state = loadState();
  const today = new Date();
  let viewYear = today.getFullYear();
  let viewMonth = today.getMonth();
  let activeView = 'overview';
  let filterType = 'all';
  let filterCategory = 'all';
  let searchQuery = '';
  let sortMode = 'date-desc';
  let statsType = 'expense';

  let sheetType = 'expense';
  let sheetCategory = 'food';
  let scExpr = '';

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      showToast('Storage full — please export a backup.');
    }
  }

  function allCategories() {
    return [...DEFAULT_CATEGORIES, ...state.customCategories];
  }

  function getCategory(id, type) {
    const list = allCategories();
    const found = list.find((c) => c.id === id);
    if (found) return found;
    return list.find((c) => c.type === type && c.id.startsWith('other')) || list[0];
  }

  function formatMoney(amount, opts = {}) {
    const cfg = CURRENCIES[state.currency] || CURRENCIES.NPR;
    const abs = Math.abs(Number(amount) || 0);
    const decimals = opts.compact ? 0 : (abs % 1 === 0 && opts.trimZero !== false ? 0 : cfg.decimals);
    const formatted = abs.toLocaleString(cfg.locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: cfg.decimals
    });
    const sign = amount < 0 ? '−' : (opts.showPlus && amount > 0 ? '+' : '');
    return `${sign}${cfg.symbol} ${formatted}`;
  }

  function currentMonthKey() {
    return `${viewYear}-${pad(viewMonth + 1)}`;
  }

  function recordsInMonth(year, monthIndex) {
    const prefix = `${year}-${pad(monthIndex + 1)}`;
    return state.records.filter((r) => (r.date || '').startsWith(prefix));
  }

  /* Theme handling */
  function applyTheme() {
    let resolved = state.theme;
    if (resolved === 'system') {
      resolved = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', resolved);
    const sun = document.getElementById('theme-icon-sun');
    const moon = document.getElementById('theme-icon-moon');
    if (sun && moon) {
      sun.hidden = resolved === 'dark';
      moon.hidden = resolved !== 'dark';
    }
    const meta = document.getElementById('meta-theme-color');
    if (meta) meta.setAttribute('content', resolved === 'dark' ? '#121514' : '#1E3A34');
    if (window.AndroidBridge && typeof window.AndroidBridge.setTheme === 'function') {
      try { window.AndroidBridge.setTheme(resolved); } catch {}
    }
  }

  let toastTimer;
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  /* Render Header & Month Bar */
  function renderChrome() {
    const subtitles = {
      overview: 'Personal cashflow',
      records: 'Search & calculate entries',
      stats: 'Spending & income breakdown',
      settings: 'Preferences & offline backups'
    };
    document.getElementById('header-subtitle').textContent = subtitles[activeView] || 'Personal cashflow';
    document.getElementById('month-label').textContent = monthLabel(viewYear, viewMonth);
    const isNow = viewYear === today.getFullYear() && viewMonth === today.getMonth();
    document.getElementById('month-today-badge').hidden = !isNow;
    document.getElementById('month-bar').classList.toggle('is-hidden', activeView === 'settings');

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === activeView);
    });
    document.querySelectorAll('.view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${activeView}`);
    });
  }

  function renderRecordRow(r) {
    const cat = getCategory(r.category, r.type);
    const bgTint = `${cat.color}1A`;
    const dateLabel = new Date(r.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const metaParts = [cat.name, r.payment || 'Cash', dateLabel];
    const signed = r.type === 'income' ? r.amount : -r.amount;
    return `
      <button type="button" class="record-item" data-edit-id="${escapeHtml(r.id)}">
        <span class="record-icon" style="background:${bgTint}; color:${cat.color}">
          ${iconSvg(cat.icon, 18)}
        </span>
        <span class="record-body">
          <span class="record-title">${escapeHtml(r.title)}</span>
          <span class="record-meta">${escapeHtml(metaParts.join(' · '))}${r.note ? ' — ' + escapeHtml(r.note) : ''}</span>
        </span>
        <span class="record-amount tabular ${r.type}">${formatMoney(signed, { showPlus: true })}</span>
      </button>
    `;
  }

  function renderEmptyState(title, subtitle) {
    return `
      <div class="empty-state">
        <div class="empty-state-icon">
          ${iconSvg('tag', 22)}
        </div>
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(subtitle)}</p>
      </div>
    `;
  }

  /* Overview View */
  function renderOverview() {
    const monthRecs = recordsInMonth(viewYear, viewMonth);
    const income = monthRecs.filter((r) => r.type === 'income').reduce((s, r) => s + r.amount, 0);
    const expense = monthRecs.filter((r) => r.type === 'expense').reduce((s, r) => s + r.amount, 0);
    const net = income - expense;

    const allIncome = state.records.filter((r) => r.type === 'income').reduce((s, r) => s + r.amount, 0);
    const allExpense = state.records.filter((r) => r.type === 'expense').reduce((s, r) => s + r.amount, 0);
    const allNet = allIncome - allExpense;

    const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;

    document.getElementById('overview-net-balance').textContent = formatMoney(net, { trimZero: false });
    document.getElementById('overview-alltime-balance').textContent = formatMoney(allNet, { trimZero: false });
    document.getElementById('overview-income').textContent = formatMoney(income);
    document.getElementById('overview-expense').textContent = formatMoney(expense);
    document.getElementById('savings-rate-badge').textContent =
      income > 0 ? (savingsRate >= 0 ? `${savingsRate}% saved` : `${Math.abs(savingsRate)}% over`) : '0% saved';

    // Budget progress
    const target = state.monthlyBudget || 0;
    const fillEl = document.getElementById('budget-progress-fill');
    const captionEl = document.getElementById('budget-caption');
    const spentEl = document.getElementById('budget-spent-label');
    const remEl = document.getElementById('budget-remaining-label');
    const editBtn = document.getElementById('btn-edit-budget');

    if (target > 0) {
      const pct = Math.min(100, (expense / target) * 100);
      const rawPct = Math.round((expense / target) * 100);
      const diff = target - expense;
      fillEl.style.width = `${pct}%`;
      fillEl.classList.toggle('warn', rawPct >= 80 && rawPct <= 100);
      fillEl.classList.toggle('over', rawPct > 100);
      captionEl.textContent = diff >= 0 ? `${rawPct}% used · ${formatMoney(diff)} left` : `${rawPct}% used · Over by ${formatMoney(Math.abs(diff))}`;
      spentEl.textContent = `Spent ${formatMoney(expense)}`;
      remEl.textContent = `Limit ${formatMoney(target)}`;
      editBtn.textContent = 'Edit';
    } else {
      fillEl.style.width = '0%';
      fillEl.className = 'progress-fill';
      captionEl.textContent = 'Set a monthly expense target to track limits';
      spentEl.textContent = `Spent ${formatMoney(expense)}`;
      remEl.textContent = 'Limit —';
      editBtn.textContent = 'Set';
    }

    // 6-Month Cashflow Chart
    const months = [];
    let maxVal = 1;
    for (let i = 5; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - i, 1);
      const recs = recordsInMonth(d.getFullYear(), d.getMonth());
      const inc = recs.filter((r) => r.type === 'income').reduce((s, r) => s + r.amount, 0);
      const exp = recs.filter((r) => r.type === 'expense').reduce((s, r) => s + r.amount, 0);
      maxVal = Math.max(maxVal, inc, exp);
      months.push({
        year: d.getFullYear(),
        month: d.getMonth(),
        label: shortMonthLabel(d.getFullYear(), d.getMonth()),
        inc,
        exp,
        current: i === 0
      });
    }

    const trendEl = document.getElementById('overview-trend-chart');
    trendEl.innerHTML = months.map((m) => {
      const ih = m.inc > 0 ? Math.max(6, Math.round((m.inc / maxVal) * 86)) : 3;
      const eh = m.exp > 0 ? Math.max(6, Math.round((m.exp / maxVal) * 86)) : 3;
      return `
        <div class="trend-col ${m.current ? 'current' : ''}" data-jump-year="${m.year}" data-jump-month="${m.month}" title="${m.label}: In ${formatMoney(m.inc)} / Out ${formatMoney(m.exp)}">
          <div class="trend-bars">
            <span class="trend-bar income" style="height:${ih}px"></span>
            <span class="trend-bar expense" style="height:${eh}px"></span>
          </div>
          <span class="trend-month">${m.label}</span>
        </div>
      `;
    }).join('');

    // Recent records (up to 6 from active month)
    const sorted = [...monthRecs].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const recentEl = document.getElementById('overview-recent-list');
    if (sorted.length === 0) {
      recentEl.innerHTML = renderEmptyState('No records this month', 'Tap the + button below to log your first income or expense.');
    } else {
      recentEl.innerHTML = sorted.slice(0, 6).map(renderRecordRow).join('');
    }
  }

  /* Records View */
  function populateCategoryFilter() {
    const sel = document.getElementById('records-category-filter');
    const current = filterCategory;
    const cats = allCategories().filter((c) => filterType === 'all' || c.type === filterType);
    sel.innerHTML = `<option value="all">All categories</option>` + cats
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
      .join('');
    if (cats.some((c) => c.id === current)) {
      sel.value = current;
    } else {
      filterCategory = 'all';
      sel.value = 'all';
    }
  }

  function renderRecords() {
    populateCategoryFilter();
    let list = recordsInMonth(viewYear, viewMonth);

    if (filterType !== 'all') {
      list = list.filter((r) => r.type === filterType);
    }
    if (filterCategory !== 'all') {
      list = list.filter((r) => r.category === filterCategory);
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((r) => {
        const cat = getCategory(r.category, r.type);
        return (
          (r.title || '').toLowerCase().includes(q) ||
          (r.note || '').toLowerCase().includes(q) ||
          (r.payment || '').toLowerCase().includes(q) ||
          cat.name.toLowerCase().includes(q)
        );
      });
    }

    const inc = list.filter((r) => r.type === 'income').reduce((s, r) => s + r.amount, 0);
    const exp = list.filter((r) => r.type === 'expense').reduce((s, r) => s + r.amount, 0);
    document.getElementById('filtered-income').textContent = formatMoney(inc, { compact: true });
    document.getElementById('filtered-expense').textContent = formatMoney(exp, { compact: true });
    document.getElementById('filtered-net').textContent = formatMoney(inc - exp, { compact: true });
    document.getElementById('filtered-count').textContent = list.length;

    document.querySelectorAll('[data-filter-type]').forEach((chip) => {
      const active = chip.dataset.filterType === filterType;
      chip.classList.toggle('active', active);
      chip.setAttribute('aria-selected', String(active));
    });

    list = [...list];
    if (sortMode === 'date-desc') list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    if (sortMode === 'date-asc') list.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    if (sortMode === 'amount-desc') list.sort((a, b) => b.amount - a.amount);
    if (sortMode === 'amount-asc') list.sort((a, b) => a.amount - b.amount);

    const container = document.getElementById('records-list');
    if (list.length === 0) {
      container.innerHTML = `<div class="records-list">${renderEmptyState('No matching records', q ? 'Try clearing your search or switching filters.' : 'Tap + to add an entry for this month.')}</div>`;
      return;
    }

    if (sortMode.startsWith('amount')) {
      container.innerHTML = `<div class="date-group-card">${list.map(renderRecordRow).join('')}</div>`;
      return;
    }

    // Group by date
    const groups = new Map();
    for (const r of list) {
      if (!groups.has(r.date)) groups.set(r.date, []);
      groups.get(r.date).push(r);
    }

    const todayIso = toIsoDate(today);
    const yest = new Date(today);
    yest.setDate(today.getDate() - 1);
    const yestIso = toIsoDate(yest);

    let html = '';
    for (const [dateStr, items] of groups.entries()) {
      const dayNet = items.reduce((s, r) => s + (r.type === 'income' ? r.amount : -r.amount), 0);
      let heading = new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      if (dateStr === todayIso) heading = 'Today · ' + heading;
      else if (dateStr === yestIso) heading = 'Yesterday · ' + heading;
      html += `
        <div class="date-group">
          <div class="date-group-header">
            <span>${escapeHtml(heading)}</span>
            <span class="tabular">${formatMoney(dayNet, { showPlus: true })}</span>
          </div>
          <div class="date-group-card">
            ${items.map(renderRecordRow).join('')}
          </div>
        </div>
      `;
    }
    container.innerHTML = html;
  }

  /* Stats View */
  function renderStats() {
    document.querySelectorAll('[data-stats-type]').forEach((btn) => {
      const active = btn.dataset.statsType === statsType;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    const recs = recordsInMonth(viewYear, viewMonth).filter((r) => r.type === statsType);
    const total = recs.reduce((s, r) => s + r.amount, 0);
    const daysInMonth = (viewYear === today.getFullYear() && viewMonth === today.getMonth())
      ? Math.max(1, today.getDate())
      : new Date(viewYear, viewMonth + 1, 0).getDate();
    const dailyAvg = total / daysInMonth;
    const largest = recs.reduce((m, r) => Math.max(m, r.amount), 0);

    document.getElementById('stats-daily-avg').textContent = formatMoney(dailyAvg, { compact: true });
    document.getElementById('stats-record-count').textContent = recs.length;
    document.getElementById('stats-largest').textContent = formatMoney(largest, { compact: true });
    document.getElementById('stats-total-label').textContent = formatMoney(total);

    // Aggregate by category
    const byCat = new Map();
    for (const r of recs) {
      const cat = getCategory(r.category, r.type);
      const entry = byCat.get(cat.id) || { cat, total: 0, count: 0 };
      entry.total += r.amount;
      entry.count += 1;
      byCat.set(cat.id, entry);
    }
    const sortedCats = [...byCat.values()].sort((a, b) => b.total - a.total);

    // Render SVG Donut
    const donutWrap = document.getElementById('stats-donut-wrap');
    const size = 180;
    const radius = 68;
    const stroke = 20;
    const circ = 2 * Math.PI * radius;

    let circles = `<circle cx="90" cy="90" r="${radius}" fill="none" stroke="var(--bg-subtle)" stroke-width="${stroke}" />`;
    if (total > 0) {
      let offset = 0;
      circles += sortedCats.map((entry) => {
        const len = (entry.total / total) * circ;
        const dash = `${Math.max(2, len - 2)} ${circ}`;
        const el = `<circle cx="90" cy="90" r="${radius}" fill="none" stroke="${entry.cat.color}" stroke-width="${stroke}" stroke-dasharray="${dash}" stroke-dashoffset="${-offset}" stroke-linecap="butt" transform="rotate(-90 90 90)" />`;
        offset += len;
        return el;
      }).join('');
    }
    donutWrap.innerHTML = `
      <svg width="${size}" height="${size}" viewBox="0 0 180 180" role="img" aria-label="${statsType} category donut chart">
        ${circles}
      </svg>
      <div class="donut-center">
        <span class="donut-center-label">Total ${statsType}</span>
        <span class="donut-center-val tabular">${formatMoney(total, { compact: true })}</span>
      </div>
    `;

    // Category Breakdown Bars
    const catListEl = document.getElementById('stats-breakdown-list');
    if (sortedCats.length === 0) {
      catListEl.innerHTML = renderEmptyState(`No ${statsType} records`, 'Add entries to see your category breakdown.');
    } else {
      catListEl.innerHTML = sortedCats.map((entry) => {
        const pct = total > 0 ? Math.round((entry.total / total) * 100) : 0;
        return `
          <div class="breakdown-item">
            <div class="breakdown-top">
              <span class="breakdown-name">
                <span class="swatch" style="background:${entry.cat.color}"></span>
                ${escapeHtml(entry.cat.name)}
                <span style="color:var(--text-muted);font-weight:500;font-size:0.74rem;">(${entry.count})</span>
              </span>
              <span class="tabular">
                <span class="breakdown-amt">${formatMoney(entry.total)}</span>
                <span class="breakdown-pct">${pct}%</span>
              </span>
            </div>
            <div class="breakdown-bar">
              <div class="breakdown-bar-fill" style="width:${Math.max(2, pct)}%; background:${entry.cat.color}"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    // Payment method breakdown
    const byPay = new Map();
    for (const r of recs) {
      const key = r.payment || 'Cash';
      byPay.set(key, (byPay.get(key) || 0) + r.amount);
    }
    const sortedPay = [...byPay.entries()].sort((a, b) => b[1] - a[1]);
    const payEl = document.getElementById('stats-payment-list');
    if (sortedPay.length === 0) {
      payEl.innerHTML = `<p class="card-caption">No data for this month yet.</p>`;
    } else {
      payEl.innerHTML = sortedPay.map(([name, amt], i) => {
        const pct = total > 0 ? Math.round((amt / total) * 100) : 0;
        const color = PALETTE[i % PALETTE.length];
        return `
          <div class="breakdown-item">
            <div class="breakdown-top">
              <span class="breakdown-name"><span class="swatch" style="background:${color}"></span>${escapeHtml(name)}</span>
              <span class="tabular"><span class="breakdown-amt">${formatMoney(amt)}</span><span class="breakdown-pct">${pct}%</span></span>
            </div>
            <div class="breakdown-bar"><div class="breakdown-bar-fill" style="width:${Math.max(2, pct)}%; background:${color}"></div></div>
          </div>
        `;
      }).join('');
    }
  }

  /* Settings View */
  function renderSettings() {
    document.getElementById('setting-currency').value = state.currency;
    document.getElementById('setting-theme').value = state.theme;
    document.getElementById('btn-setting-budget').textContent = state.monthlyBudget > 0 ? formatMoney(state.monthlyBudget) : 'Not set';
    document.getElementById('storage-count-label').textContent = `${state.records.length} record${state.records.length === 1 ? '' : 's'} saved locally`;

    const customEl = document.getElementById('custom-category-list');
    if (state.customCategories.length === 0) {
      customEl.innerHTML = `<span class="card-caption">No custom categories yet. Tap + Add to create one.</span>`;
    } else {
      customEl.innerHTML = state.customCategories.map((c) => `
        <span class="cat-tag">
          <span class="swatch" style="background:${c.color}"></span>
          ${escapeHtml(c.name)} (${c.type === 'income' ? 'In' : 'Out'})
          <button type="button" data-del-cat="${escapeHtml(c.id)}" aria-label="Remove ${escapeHtml(c.name)}">&times;</button>
        </span>
      `).join('');
    }
  }

  function renderAll() {
    renderChrome();
    if (activeView === 'overview') renderOverview();
    if (activeView === 'records') renderRecords();
    if (activeView === 'stats') renderStats();
    if (activeView === 'settings') renderSettings();
  }

  /* Add / Edit Sheet */
  function renderSheetCategories() {
    const cats = allCategories().filter((c) => c.type === sheetType);
    if (!cats.some((c) => c.id === sheetCategory)) {
      sheetCategory = cats[0].id;
    }
    const picker = document.getElementById('category-picker');
    picker.innerHTML = cats.map((c) => `
      <button type="button" class="cat-pill ${c.id === sheetCategory ? 'active' : ''}" data-pick-cat="${escapeHtml(c.id)}">
        ${iconSvg(c.icon, 14)}
        ${escapeHtml(c.name)}
      </button>
    `).join('');
  }

  function updateAmountPreview() {
    const input = document.getElementById('record-amount').value.trim();
    const preview = document.getElementById('amount-eval-preview');
    preview.classList.remove('error');
    if (!input) {
      preview.textContent = '';
      return;
    }
    if (!hasOperator(input)) {
      preview.textContent = '';
      return;
    }
    const val = safeEvaluate(input);
    if (val === null) {
      preview.textContent = 'Check expression';
      preview.classList.add('error');
    } else {
      preview.textContent = `= ${formatMoney(val, { trimZero: false })}`;
    }
  }

  function openRecordSheet({ editRecord = null, presetType = null, presetAmount = null } = {}) {
    const cfg = CURRENCIES[state.currency] || CURRENCIES.NPR;
    document.getElementById('sheet-currency-symbol').textContent = cfg.symbol;
    document.getElementById('inline-keypad').hidden = true;
    document.getElementById('btn-toggle-calc').setAttribute('aria-expanded', 'false');

    if (editRecord) {
      document.getElementById('sheet-title').textContent = 'Edit Record';
      document.getElementById('record-id').value = editRecord.id;
      document.getElementById('record-amount').value = String(editRecord.amount);
      document.getElementById('record-title').value = editRecord.title;
      document.getElementById('record-date').value = editRecord.date;
      document.getElementById('record-payment').value = editRecord.payment || 'Cash';
      document.getElementById('record-note').value = editRecord.note || '';
      sheetType = editRecord.type;
      sheetCategory = editRecord.category;
      document.getElementById('btn-delete-record').hidden = false;
      document.getElementById('btn-save-record').textContent = 'Update Record';
    } else {
      document.getElementById('sheet-title').textContent = 'New Record';
      document.getElementById('record-id').value = '';
      document.getElementById('record-amount').value = presetAmount !== null ? String(presetAmount) : '';
      document.getElementById('record-title').value = '';
      const defaultDate = (viewYear === today.getFullYear() && viewMonth === today.getMonth())
        ? toIsoDate(today)
        : toIsoDate(new Date(viewYear, viewMonth, 1));
      document.getElementById('record-date').value = defaultDate;
      document.getElementById('record-payment').value = 'Cash';
      document.getElementById('record-note').value = '';
      sheetType = presetType || 'expense';
      sheetCategory = sheetType === 'income' ? 'salary' : 'food';
      document.getElementById('btn-delete-record').hidden = true;
      document.getElementById('btn-save-record').textContent = 'Save Record';
    }

    syncTypeButtons();
    renderSheetCategories();
    updateAmountPreview();
    document.getElementById('record-sheet-backdrop').hidden = false;
    setTimeout(() => document.getElementById('record-amount').focus(), 60);
  }

  function closeRecordSheet() {
    document.getElementById('record-sheet-backdrop').hidden = true;
  }

  function syncTypeButtons() {
    document.getElementById('type-btn-expense').classList.toggle('active', sheetType === 'expense');
    document.getElementById('type-btn-income').classList.toggle('active', sheetType === 'income');
  }

  /* Quick Standalone Calculator */
  function updateScDisplay() {
    const exprEl = document.getElementById('sc-expr');
    const resEl = document.getElementById('sc-res');
    exprEl.textContent = scExpr ? scExpr.replace(/\*/g, '×').replace(/\//g, '÷') : '0';
    const val = scExpr ? safeEvaluate(scExpr) : 0;
    resEl.textContent = val !== null ? formatMoney(val) : '—';
  }

  function openCalcSheet() {
    updateScDisplay();
    document.getElementById('calc-sheet-backdrop').hidden = false;
  }

  function closeCalcSheet() {
    document.getElementById('calc-sheet-backdrop').hidden = true;
  }

  /* CSV / JSON Export & Import */
  function csvCell(v) {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  }

  function downloadFile(filename, content, mime) {
    if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') {
      try {
        window.AndroidBridge.saveFile(filename, content, mime);
        return;
      } catch {}
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportCsv() {
    const header = ['Date', 'Type', 'Title', 'Category', 'Amount', 'Currency', 'Payment', 'Note'];
    const rows = [...state.records]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .map((r) => [
        r.date,
        r.type,
        r.title,
        getCategory(r.category, r.type).name,
        r.amount.toFixed(2),
        state.currency,
        r.payment || 'Cash',
        r.note || ''
      ].map(csvCell).join(','));
    downloadFile(`pocketledger-records-${toIsoDate(today)}.csv`, [header.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
    showToast(`Exported ${state.records.length} records to CSV`);
  }

  function exportJson() {
    const payload = {
      app: 'PocketLedger',
      version: 1,
      exportedAt: new Date().toISOString(),
      ...state
    };
    downloadFile(`pocketledger-backup-${toIsoDate(today)}.json`, JSON.stringify(payload, null, 2), 'application/json');
    showToast('JSON backup saved');
  }

  function handleImportFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed.records)) throw new Error('Invalid backup format');
        const cleaned = parsed.records
          .filter((r) => r && typeof r.amount === 'number' && Number.isFinite(r.amount) && r.amount > 0 && (r.type === 'income' || r.type === 'expense'))
          .map((r) => ({
            id: typeof r.id === 'string' && r.id ? r.id : generateId(),
            type: r.type,
            amount: Math.round(r.amount * 100) / 100,
            title: String(r.title || 'Untitled').slice(0, 60),
            category: String(r.category || (r.type === 'income' ? 'other_inc' : 'other_exp')),
            date: /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : toIsoDate(today),
            payment: String(r.payment || 'Cash'),
            note: String(r.note || '').slice(0, 120)
          }));
        state.records = cleaned;
        if (Array.isArray(parsed.customCategories)) {
          state.customCategories = parsed.customCategories
            .filter((c) => c && c.id && c.name && (c.type === 'income' || c.type === 'expense'))
            .map((c) => ({ id: String(c.id), name: String(c.name).slice(0, 24), type: c.type, color: String(c.color || '#0D7A5F'), icon: 'tag' }));
        }
        if (CURRENCIES[parsed.currency]) state.currency = parsed.currency;
        if (typeof parsed.monthlyBudget === 'number' && parsed.monthlyBudget >= 0) state.monthlyBudget = parsed.monthlyBudget;
        saveState();
        renderAll();
        showToast(`Restored ${cleaned.length} records`);
      } catch {
        showToast('Could not read backup file.');
      }
    };
    reader.readAsText(file);
  }

  /* Budget Edit Prompt */
  function editMonthlyBudget() {
    const raw = window.prompt(`Set monthly expense budget (${CURRENCIES[state.currency].symbol}):`, String(state.monthlyBudget || 0));
    if (raw === null) return;
    const val = safeEvaluate(raw);
    if (val === null || val < 0) {
      showToast('Please enter a valid number.');
      return;
    }
    state.monthlyBudget = val;
    saveState();
    renderAll();
    showToast(val > 0 ? `Budget set to ${formatMoney(val)}` : 'Budget cleared');
  }

  /* Event Wiring */
  function bindEvents() {
    // Bottom nav tabs
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeView = btn.dataset.view;
        renderAll();
        document.getElementById('app-main').scrollTop = 0;
      });
    });

    // Month switcher
    document.getElementById('btn-prev-month').addEventListener('click', () => {
      viewMonth--;
      if (viewMonth < 0) { viewMonth = 11; viewYear--; }
      renderAll();
    });
    document.getElementById('btn-next-month').addEventListener('click', () => {
      viewMonth++;
      if (viewMonth > 11) { viewMonth = 0; viewYear++; }
      renderAll();
    });
    document.getElementById('btn-current-month').addEventListener('click', () => {
      viewYear = today.getFullYear();
      viewMonth = today.getMonth();
      renderAll();
    });

    // Theme quick toggle
    document.getElementById('btn-theme-toggle').addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      state.theme = current === 'dark' ? 'light' : 'dark';
      saveState();
      applyTheme();
      if (activeView === 'settings') renderSettings();
    });

    // Header Quick Calculator
    document.getElementById('btn-quick-calc').addEventListener('click', openCalcSheet);
    document.getElementById('btn-close-calc').addEventListener('click', closeCalcSheet);
    document.getElementById('calc-sheet-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'calc-sheet-backdrop') closeCalcSheet();
    });
    document.getElementById('sc-keypad').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sc]');
      if (!btn) return;
      const k = btn.dataset.sc;
      if (k === 'C') scExpr = '';
      else if (k === 'DEL') scExpr = scExpr.slice(0, -1);
      else if (k === '=') {
        const res = safeEvaluate(scExpr);
        if (res !== null) scExpr = String(res);
      } else {
        scExpr += k;
      }
      updateScDisplay();
    });
    document.getElementById('btn-sc-use-expense').addEventListener('click', () => {
      const val = safeEvaluate(scExpr);
      closeCalcSheet();
      openRecordSheet({ presetType: 'expense', presetAmount: val !== null && val > 0 ? val : null });
    });
    document.getElementById('btn-sc-use-income').addEventListener('click', () => {
      const val = safeEvaluate(scExpr);
      closeCalcSheet();
      openRecordSheet({ presetType: 'income', presetAmount: val !== null && val > 0 ? val : null });
    });

    // FAB Add
    document.getElementById('btn-open-add').addEventListener('click', () => openRecordSheet());
    document.getElementById('btn-close-sheet').addEventListener('click', closeRecordSheet);
    document.getElementById('record-sheet-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'record-sheet-backdrop') closeRecordSheet();
    });

    // Overview shortcuts
    document.getElementById('btn-see-all-records').addEventListener('click', () => {
      filterType = 'all';
      activeView = 'records';
      renderAll();
    });
    document.getElementById('btn-filter-income-shortcut').addEventListener('click', () => {
      filterType = 'income';
      activeView = 'records';
      renderAll();
    });
    document.getElementById('btn-filter-expense-shortcut').addEventListener('click', () => {
      filterType = 'expense';
      activeView = 'records';
      renderAll();
    });
    document.getElementById('btn-edit-budget').addEventListener('click', editMonthlyBudget);
    document.getElementById('btn-setting-budget').addEventListener('click', editMonthlyBudget);

    // Jump month from 6-month trend bars
    document.getElementById('overview-trend-chart').addEventListener('click', (e) => {
      const col = e.target.closest('[data-jump-year]');
      if (!col) return;
      viewYear = Number(col.dataset.jumpYear);
      viewMonth = Number(col.dataset.jumpMonth);
      renderAll();
    });

    // Tap record to edit (delegated across Overview & Records)
    document.getElementById('app-main').addEventListener('click', (e) => {
      const row = e.target.closest('[data-edit-id]');
      if (!row) return;
      const rec = state.records.find((r) => r.id === row.dataset.editId);
      if (rec) openRecordSheet({ editRecord: rec });
    });

    // Records filters & search
    const searchInput = document.getElementById('records-search');
    const clearBtn = document.getElementById('btn-clear-search');
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      clearBtn.hidden = !searchQuery;
      renderRecords();
    });
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      searchQuery = '';
      clearBtn.hidden = true;
      renderRecords();
    });
    document.getElementById('records-sort').addEventListener('change', (e) => {
      sortMode = e.target.value;
      renderRecords();
    });
    document.getElementById('records-category-filter').addEventListener('change', (e) => {
      filterCategory = e.target.value;
      renderRecords();
    });
    document.querySelectorAll('[data-filter-type]').forEach((chip) => {
      chip.addEventListener('click', () => {
        filterType = chip.dataset.filterType;
        renderRecords();
      });
    });

    // Stats segment toggle
    document.querySelectorAll('[data-stats-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        statsType = btn.dataset.statsType;
        renderStats();
      });
    });

    // Settings controls
    document.getElementById('setting-currency').addEventListener('change', (e) => {
      state.currency = e.target.value;
      saveState();
      renderAll();
      showToast(`Currency updated to ${state.currency}`);
    });
    document.getElementById('setting-theme').addEventListener('change', (e) => {
      state.theme = e.target.value;
      saveState();
      applyTheme();
    });
    document.getElementById('btn-add-category').addEventListener('click', () => {
      const name = window.prompt('New category name:');
      if (!name || !name.trim()) return;
      const isIncome = window.confirm('Tap OK for an Income category, or Cancel for an Expense category.');
      const type = isIncome ? 'income' : 'expense';
      const id = 'cust_' + Date.now().toString(36);
      const color = PALETTE[state.customCategories.length % PALETTE.length];
      state.customCategories.push({ id, name: name.trim().slice(0, 24), type, color, icon: 'tag' });
      saveState();
      renderSettings();
      showToast(`Added "${name.trim()}"`);
    });
    document.getElementById('custom-category-list').addEventListener('click', (e) => {
      const del = e.target.closest('[data-del-cat]');
      if (!del) return;
      const id = del.dataset.delCat;
      state.customCategories = state.customCategories.filter((c) => c.id !== id);
      saveState();
      renderSettings();
      showToast('Category removed');
    });
    document.getElementById('btn-export-csv').addEventListener('click', exportCsv);
    document.getElementById('btn-export-json').addEventListener('click', exportJson);
    document.getElementById('btn-import-json').addEventListener('click', () => {
      document.getElementById('import-file-input').click();
    });
    document.getElementById('import-file-input').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleImportFile(file);
      e.target.value = '';
    });
    document.getElementById('btn-load-sample').addEventListener('click', () => {
      if (!window.confirm('Replace current records with fresh sample records?')) return;
      state.records = buildSampleRecords();
      saveState();
      renderAll();
      showToast('Sample records loaded');
    });
    document.getElementById('btn-clear-all').addEventListener('click', () => {
      if (!window.confirm('Delete all stored income and expense records? This cannot be undone.')) return;
      state.records = [];
      saveState();
      renderAll();
      showToast('All records cleared');
    });

    // Record Sheet Form Controls
    document.getElementById('type-btn-expense').addEventListener('click', () => {
      sheetType = 'expense';
      syncTypeButtons();
      renderSheetCategories();
    });
    document.getElementById('type-btn-income').addEventListener('click', () => {
      sheetType = 'income';
      syncTypeButtons();
      renderSheetCategories();
    });
    document.getElementById('category-picker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-cat]');
      if (!btn) return;
      sheetCategory = btn.dataset.pickCat;
      renderSheetCategories();
    });

    const amountInput = document.getElementById('record-amount');
    amountInput.addEventListener('input', updateAmountPreview);

    const calcToggle = document.getElementById('btn-toggle-calc');
    const keypad = document.getElementById('inline-keypad');
    calcToggle.addEventListener('click', () => {
      const open = keypad.hidden;
      keypad.hidden = !open;
      calcToggle.setAttribute('aria-expanded', String(open));
    });
    keypad.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-key]');
      if (!btn) return;
      const k = btn.dataset.key;
      if (k === 'C') amountInput.value = '';
      else if (k === 'DEL') amountInput.value = amountInput.value.slice(0, -1);
      else if (k === '=') {
        const val = safeEvaluate(amountInput.value);
        if (val !== null) amountInput.value = String(val);
      } else {
        amountInput.value += k;
      }
      updateAmountPreview();
    });

    // Save / Update Record
    document.getElementById('record-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const rawAmt = amountInput.value.trim();
      const val = safeEvaluate(rawAmt);
      if (val === null || val <= 0) {
        const preview = document.getElementById('amount-eval-preview');
        preview.textContent = 'Enter an amount greater than 0';
        preview.classList.add('error');
        amountInput.focus();
        return;
      }
      const title = document.getElementById('record-title').value.trim();
      if (!title) {
        document.getElementById('record-title').focus();
        return;
      }
      const date = document.getElementById('record-date').value || toIsoDate(today);
      const payment = document.getElementById('record-payment').value || 'Cash';
      const note = document.getElementById('record-note').value.trim();
      const existingId = document.getElementById('record-id').value;

      if (existingId) {
        const idx = state.records.findIndex((r) => r.id === existingId);
        if (idx !== -1) {
          state.records[idx] = { id: existingId, type: sheetType, amount: val, title, category: sheetCategory, date, payment, note };
          showToast('Record updated');
        }
      } else {
        state.records.push({ id: generateId(), type: sheetType, amount: val, title, category: sheetCategory, date, payment, note });
        showToast(`${sheetType === 'income' ? 'Income' : 'Expense'} saved`);
      }

      // Jump view to record's month so user sees it immediately
      const parts = date.split('-').map(Number);
      if (parts.length === 3 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
        viewYear = parts[0];
        viewMonth = parts[1] - 1;
      }

      saveState();
      closeRecordSheet();
      renderAll();
    });

    // Delete Record
    document.getElementById('btn-delete-record').addEventListener('click', () => {
      const id = document.getElementById('record-id').value;
      if (!id) return;
      if (!window.confirm('Delete this record?')) return;
      state.records = state.records.filter((r) => r.id !== id);
      saveState();
      closeRecordSheet();
      renderAll();
      showToast('Record deleted');
    });

    // Escape closes active modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!document.getElementById('record-sheet-backdrop').hidden) closeRecordSheet();
        if (!document.getElementById('calc-sheet-backdrop').hidden) closeCalcSheet();
      }
    });

    // System theme change listener
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        if (state.theme === 'system') applyTheme();
      });
    }
  }

  /* Android Back button hook */
  window.__handleBackPress = function () {
    const recSheet = document.getElementById('record-sheet-backdrop');
    if (recSheet && !recSheet.hidden) { closeRecordSheet(); return true; }
    const calcSheet = document.getElementById('calc-sheet-backdrop');
    if (calcSheet && !calcSheet.hidden) { closeCalcSheet(); return true; }
    if (activeView !== 'overview') {
      activeView = 'overview';
      renderAll();
      return true;
    }
    return false;
  };

  /* Init */
  applyTheme();
  bindEvents();
  renderAll();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
