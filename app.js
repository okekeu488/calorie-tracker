/* ============================
   CalorieFlow — App Logic
   ============================ */

(function () {
  'use strict';

  // ─── Constants ──────────────────────────────────────────
  const STORAGE_KEYS = {
    ENTRIES: 'calorieflow_entries',
    GOALS: 'calorieflow_goals',
  };

  const MEAL_META = {
    breakfast: { icon: '🌅', label: 'Breakfast' },
    lunch:    { icon: '☀️', label: 'Lunch' },
    dinner:   { icon: '🌙', label: 'Dinner' },
    snack:    { icon: '🍿', label: 'Snack' },
  };

  const MEAL_ORDER = ['breakfast', 'lunch', 'dinner', 'snack'];

  const DEFAULT_GOALS = {
    calories: 2000,
    protein: 150,
    carbs: 250,
    fat: 65,
  };

  const CIRCUMFERENCE = 2 * Math.PI * 85; // ~534.07

  // ─── State ──────────────────────────────────────────────
  let currentDate = getTodayStr();
  let selectedMeal = 'breakfast';
  let goals = loadGoals();

  // ─── DOM References ─────────────────────────────────────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const dom = {
    // Dashboard
    caloriesConsumed: $('#calories-consumed'),
    caloriesGoal: $('#calories-goal'),
    progressCircle: $('#progress-circle'),
    macroProtein: $('#macro-protein'),
    macroCarbs: $('#macro-carbs'),
    macroFat: $('#macro-fat'),
    barProtein: $('#bar-protein'),
    barCarbs: $('#bar-carbs'),
    barFat: $('#bar-fat'),
    remainingCard: $('#remaining-card'),
    remainingLabel: $('#remaining-label'),
    remainingValue: $('#remaining-value'),

    // Date nav
    currentDate: $('#current-date'),
    dateLabel: $('#date-label'),
    btnPrevDay: $('#btn-prev-day'),
    btnNextDay: $('#btn-next-day'),

    // Form
    entryForm: $('#entry-form'),
    foodName: $('#food-name'),
    foodCalories: $('#food-calories'),
    foodProtein: $('#food-protein'),
    foodCarbs: $('#food-carbs'),
    foodFat: $('#food-fat'),
    mealTabs: $('#meal-tabs'),

    // Log
    foodLog: $('#food-log'),
    emptyState: $('#empty-state'),
    entryCount: $('#entry-count'),

    // Weekly
    weeklyChart: $('#weekly-chart'),

    // Settings
    btnSettings: $('#btn-settings'),
    btnCloseModal: $('#btn-close-modal'),
    settingsModal: $('#settings-modal'),
    settingsForm: $('#settings-form'),
    goalCalories: $('#goal-calories'),
    goalProtein: $('#goal-protein'),
    goalCarbs: $('#goal-carbs'),
    goalFat: $('#goal-fat'),

    // Clear
    btnClearDay: $('#btn-clear-day'),

    // Toast
    toastContainer: $('#toast-container'),
  };

  // ─── Utility Functions ──────────────────────────────────
  function getTodayStr() {
    return formatDateStr(new Date());
  }

  function formatDateStr(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseDateStr(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function formatDisplayDate(dateStr) {
    const date = parseDateStr(dateStr);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }

  function getDateLabel(dateStr) {
    const today = getTodayStr();
    if (dateStr === today) return 'Today';
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (dateStr === formatDateStr(yesterday)) return 'Yesterday';
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    if (dateStr === formatDateStr(tomorrow)) return 'Tomorrow';
    return '';
  }

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  }

  function formatTime(timestamp) {
    const d = new Date(timestamp);
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  }

  // ─── LocalStorage Helpers ──────────────────────────────
  function loadAllEntries() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ENTRIES);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveAllEntries(allEntries) {
    localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(allEntries));
  }

  function getEntriesForDate(dateStr) {
    const all = loadAllEntries();
    return all[dateStr] || [];
  }

  function setEntriesForDate(dateStr, entries) {
    const all = loadAllEntries();
    if (entries.length === 0) {
      delete all[dateStr];
    } else {
      all[dateStr] = entries;
    }
    saveAllEntries(all);
  }

  function loadGoals() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.GOALS);
      return raw ? { ...DEFAULT_GOALS, ...JSON.parse(raw) } : { ...DEFAULT_GOALS };
    } catch {
      return { ...DEFAULT_GOALS };
    }
  }

  function saveGoals(g) {
    localStorage.setItem(STORAGE_KEYS.GOALS, JSON.stringify(g));
  }

  // ─── Toast Notifications ───────────────────────────────
  function showToast(message, type = 'success') {
    const icons = { success: '✅', error: '❌', info: 'ℹ️' };
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span class="toast-icon">${icons[type] || '✅'}</span><span>${message}</span>`;
    dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.animation = 'toastOut 0.3s ease-out forwards';
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  }

  // ─── Dashboard Rendering ───────────────────────────────
  function calcTotals(entries) {
    return entries.reduce(
      (acc, e) => ({
        calories: acc.calories + (e.calories || 0),
        protein: acc.protein + (e.protein || 0),
        carbs: acc.carbs + (e.carbs || 0),
        fat: acc.fat + (e.fat || 0),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }

  function updateDashboard(entries) {
    const totals = calcTotals(entries);
    const pct = goals.calories > 0 ? totals.calories / goals.calories : 0;
    const isOver = pct > 1;

    // Animate calorie number
    animateNumber(dom.caloriesConsumed, totals.calories);
    dom.caloriesGoal.textContent = goals.calories;

    // Progress ring
    const offset = CIRCUMFERENCE - Math.min(pct, 1) * CIRCUMFERENCE;
    dom.progressCircle.style.strokeDasharray = CIRCUMFERENCE;
    dom.progressCircle.style.strokeDashoffset = offset;
    dom.progressCircle.classList.toggle('over', isOver);

    // Macros
    dom.macroProtein.textContent = `${Math.round(totals.protein)}g`;
    dom.macroCarbs.textContent = `${Math.round(totals.carbs)}g`;
    dom.macroFat.textContent = `${Math.round(totals.fat)}g`;

    const pPct = goals.protein > 0 ? Math.min((totals.protein / goals.protein) * 100, 100) : 0;
    const cPct = goals.carbs > 0 ? Math.min((totals.carbs / goals.carbs) * 100, 100) : 0;
    const fPct = goals.fat > 0 ? Math.min((totals.fat / goals.fat) * 100, 100) : 0;

    dom.barProtein.style.width = pPct + '%';
    dom.barCarbs.style.width = cPct + '%';
    dom.barFat.style.width = fPct + '%';

    // Remaining
    const remaining = goals.calories - totals.calories;
    dom.remainingCard.classList.toggle('over', remaining < 0);
    dom.remainingLabel.textContent = remaining >= 0 ? 'Remaining' : 'Over by';
    dom.remainingValue.textContent = Math.abs(Math.round(remaining));
  }

  function animateNumber(el, target) {
    const start = parseInt(el.textContent) || 0;
    if (start === target) return;
    const duration = 400;
    const startTime = performance.now();
    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      el.textContent = Math.round(start + (target - start) * eased);
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // ─── Date Navigation ───────────────────────────────────
  function updateDateDisplay() {
    dom.currentDate.textContent = formatDisplayDate(currentDate);
    const label = getDateLabel(currentDate);
    dom.dateLabel.textContent = label;
    dom.dateLabel.style.display = label ? 'inline' : 'none';
  }

  function navigateDate(offset) {
    const d = parseDateStr(currentDate);
    d.setDate(d.getDate() + offset);
    currentDate = formatDateStr(d);
    renderAll();
  }

  // ─── Food Log Rendering ────────────────────────────────
  function renderFoodLog(entries) {
    // Clear existing entries (keep empty state)
    dom.foodLog.querySelectorAll('.meal-group').forEach((g) => g.remove());

    if (entries.length === 0) {
      dom.emptyState.style.display = 'flex';
      dom.entryCount.textContent = '0 entries';
      return;
    }

    dom.emptyState.style.display = 'none';
    dom.entryCount.textContent = `${entries.length} entr${entries.length === 1 ? 'y' : 'ies'}`;

    // Group by meal
    const groups = {};
    entries.forEach((e) => {
      const meal = e.meal || 'snack';
      if (!groups[meal]) groups[meal] = [];
      groups[meal].push(e);
    });

    // Render in meal order
    MEAL_ORDER.forEach((meal) => {
      if (!groups[meal] || groups[meal].length === 0) return;

      const meta = MEAL_META[meal];
      const mealEntries = groups[meal];
      const mealCals = mealEntries.reduce((s, e) => s + (e.calories || 0), 0);

      const groupEl = document.createElement('div');
      groupEl.className = 'meal-group';

      groupEl.innerHTML = `
        <div class="meal-group-header">
          <span class="meal-group-icon">${meta.icon}</span>
          <span class="meal-group-title">${meta.label}</span>
          <span class="meal-group-cals">${mealCals} kcal</span>
        </div>
      `;

      mealEntries.forEach((entry) => {
        const entryEl = document.createElement('div');
        entryEl.className = 'food-entry';
        entryEl.innerHTML = `
          <div class="food-entry-info">
            <div class="food-entry-name" title="${escapeHtml(entry.name)}">${escapeHtml(entry.name)}</div>
            <div class="food-entry-macros">
              <span class="food-macro p">P: ${entry.protein || 0}g</span>
              <span class="food-macro c">C: ${entry.carbs || 0}g</span>
              <span class="food-macro f">F: ${entry.fat || 0}g</span>
            </div>
          </div>
          <span class="food-entry-time">${formatTime(entry.timestamp)}</span>
          <span class="food-entry-cal">${entry.calories}<small> kcal</small></span>
          <button class="btn-delete-entry" data-id="${entry.id}" aria-label="Delete ${escapeHtml(entry.name)}" title="Delete">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        `;
        groupEl.appendChild(entryEl);
      });

      dom.foodLog.appendChild(groupEl);
    });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ─── Weekly Chart ───────────────────────────────────────
  function renderWeeklyChart() {
    dom.weeklyChart.innerHTML = '';
    const today = new Date();
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    // Get last 7 days
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      days.push(d);
    }

    // Find max calories for scaling
    let maxCal = goals.calories;
    days.forEach((d) => {
      const dateStr = formatDateStr(d);
      const entries = getEntriesForDate(dateStr);
      const total = calcTotals(entries).calories;
      if (total > maxCal) maxCal = total;
    });

    days.forEach((d) => {
      const dateStr = formatDateStr(d);
      const isToday = dateStr === getTodayStr();
      const entries = getEntriesForDate(dateStr);
      const total = calcTotals(entries).calories;
      const pct = maxCal > 0 ? (total / maxCal) * 100 : 0;
      const isOver = total > goals.calories;

      const dayEl = document.createElement('div');
      dayEl.className = `week-day${isToday ? ' is-today' : ''}`;

      dayEl.innerHTML = `
        <span class="week-day-label">${dayNames[d.getDay()]}</span>
        <div class="week-day-bar-track">
          <div class="week-day-bar-fill${isOver ? ' over' : ''}${isToday ? ' today' : ''}" style="height: ${Math.max(pct, 2)}%"></div>
        </div>
        <span class="week-day-cal">${total > 0 ? total : '—'}</span>
      `;

      dom.weeklyChart.appendChild(dayEl);
    });
  }

  // ─── Add Entry ──────────────────────────────────────────
  function addEntry(name, calories, protein, carbs, fat, meal) {
    const entry = {
      id: generateId(),
      name: name.trim(),
      calories: Math.round(Number(calories) || 0),
      protein: Math.round((Number(protein) || 0) * 10) / 10,
      carbs: Math.round((Number(carbs) || 0) * 10) / 10,
      fat: Math.round((Number(fat) || 0) * 10) / 10,
      meal: meal || selectedMeal,
      timestamp: Date.now(),
    };

    const entries = getEntriesForDate(currentDate);
    entries.push(entry);
    setEntriesForDate(currentDate, entries);

    showToast(`Added ${entry.name} (${entry.calories} kcal)`, 'success');
    renderAll();
  }

  function deleteEntry(id) {
    let entries = getEntriesForDate(currentDate);
    const entry = entries.find((e) => e.id === id);
    entries = entries.filter((e) => e.id !== id);
    setEntriesForDate(currentDate, entries);

    if (entry) {
      showToast(`Removed ${entry.name}`, 'info');
    }
    renderAll();
  }

  function clearDay() {
    const entries = getEntriesForDate(currentDate);
    if (entries.length === 0) {
      showToast('No entries to clear', 'info');
      return;
    }
    if (confirm(`Clear all ${entries.length} entries for ${formatDisplayDate(currentDate)}?`)) {
      setEntriesForDate(currentDate, []);
      showToast('Day cleared', 'info');
      renderAll();
    }
  }

  // ─── Render All ─────────────────────────────────────────
  function renderAll() {
    updateDateDisplay();
    const entries = getEntriesForDate(currentDate);
    updateDashboard(entries);
    renderFoodLog(entries);
    renderWeeklyChart();
  }

  // ─── Event Handlers ─────────────────────────────────────
  function initEventListeners() {
    // Date navigation
    dom.btnPrevDay.addEventListener('click', () => navigateDate(-1));
    dom.btnNextDay.addEventListener('click', () => navigateDate(1));

    // Meal tabs
    dom.mealTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.meal-tab');
      if (!tab) return;
      dom.mealTabs.querySelectorAll('.meal-tab').forEach((t) => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      selectedMeal = tab.dataset.meal;
    });

    // Entry form
    dom.entryForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = dom.foodName.value.trim();
      const cal = dom.foodCalories.value;
      if (!name || !cal) return;

      addEntry(
        name,
        cal,
        dom.foodProtein.value,
        dom.foodCarbs.value,
        dom.foodFat.value,
        selectedMeal
      );

      dom.entryForm.reset();
      dom.foodName.focus();
    });

    // Quick add buttons
    document.querySelectorAll('.quick-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        addEntry(
          btn.dataset.name,
          btn.dataset.cal,
          btn.dataset.p,
          btn.dataset.c,
          btn.dataset.f,
          selectedMeal
        );
      });
    });

    // Delete entries (event delegation)
    dom.foodLog.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-delete-entry');
      if (!btn) return;
      deleteEntry(btn.dataset.id);
    });

    // Clear day
    dom.btnClearDay.addEventListener('click', clearDay);

    // Settings modal
    dom.btnSettings.addEventListener('click', () => {
      dom.goalCalories.value = goals.calories;
      dom.goalProtein.value = goals.protein;
      dom.goalCarbs.value = goals.carbs;
      dom.goalFat.value = goals.fat;
      dom.settingsModal.classList.add('active');
    });

    dom.btnCloseModal.addEventListener('click', () => {
      dom.settingsModal.classList.remove('active');
    });

    dom.settingsModal.addEventListener('click', (e) => {
      if (e.target === dom.settingsModal) {
        dom.settingsModal.classList.remove('active');
      }
    });

    dom.settingsForm.addEventListener('submit', (e) => {
      e.preventDefault();
      goals.calories = Number(dom.goalCalories.value) || DEFAULT_GOALS.calories;
      goals.protein = Number(dom.goalProtein.value) || DEFAULT_GOALS.protein;
      goals.carbs = Number(dom.goalCarbs.value) || DEFAULT_GOALS.carbs;
      goals.fat = Number(dom.goalFat.value) || DEFAULT_GOALS.fat;
      saveGoals(goals);
      dom.settingsModal.classList.remove('active');
      showToast('Goals updated!', 'success');
      renderAll();
    });

    // Keyboard: Escape to close modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && dom.settingsModal.classList.contains('active')) {
        dom.settingsModal.classList.remove('active');
      }
    });
  }

  // ─── Initialize ─────────────────────────────────────────
  function init() {
    initEventListeners();
    renderAll();
  }

  // Boot
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
