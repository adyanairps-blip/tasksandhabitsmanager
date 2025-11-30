(function () {
  const STORAGE_KEY = "habitTracker.habits.v1";

  /** @typedef {"pending" | "completed" | "not-continued"} HabitStatus */

/**
   * @typedef Habit
   * @property {string} id
   * @property {string} title
   * @property {string} description
   * @property {string} targetTime HH:MM in 24h format
   * @property {HabitStatus} status
   * @property {string | null} lastCompletedDate YYYY-MM-DD or null
   * @property {string | null} lastEvaluatedDate YYYY-MM-DD or null
   * @property {number} currentStreak Number of consecutive days completed (including today if completed)
   * @property {number} longestStreak Longest streak ever achieved
   * @property {number} createdAt
   * @property {number} updatedAt
   */

  /** @type {Habit[]} */
  let habits = [];
  let editingHabitId = null;

  const form = document.getElementById("habit-form");
  const titleInput = document.getElementById("habit-title");
  const descriptionInput = document.getElementById("habit-description");
  const timeInput = document.getElementById("habit-time");
  const submitBtn = document.getElementById("habit-submit-btn");
  const cancelEditBtn = document.getElementById("habit-cancel-edit-btn");

  const habitListEl = document.getElementById("habit-list");
  const habitSummaryEl = document.getElementById("habit-summary");

  function loadHabits() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map((habit) => ({
        status: "pending",
        lastCompletedDate: null,
        lastEvaluatedDate: null,
        currentStreak: 0,
        longestStreak: 0,
        ...habit,
      }));
    } catch (err) {
      console.error("Failed to parse habits from localStorage", err);
      return [];
    }
  }

  function saveHabits() {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(habits));
  }

  function formatDateOnly(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseTargetToday(targetTime, now) {
    const [hStr, mStr] = targetTime.split(":");
    const h = Number(hStr) || 0;
    const m = Number(mStr) || 0;
    const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
    return candidate;
  }

  function getNextTargetDate(targetTime, now) {
    const todayTarget = parseTargetToday(targetTime, now);
    if (now.getTime() <= todayTarget.getTime()) return todayTarget;
    // Tomorrow
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
    const [hStr, mStr] = targetTime.split(":");
    const h = Number(hStr) || 0;
    const m = Number(mStr) || 0;
    return new Date(
      tomorrow.getFullYear(),
      tomorrow.getMonth(),
      tomorrow.getDate(),
      h,
      m,
      0,
      0
    );
  }

  function formatCountdown(ms) {
    if (ms < 0) ms = 0;
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const two = (n) => String(n).padStart(2, "0");
    return `${two(hours)}:${two(minutes)}:${two(seconds)}`;
  }

  function applyDailyState(now) {
    const todayStr = formatDateOnly(now);
    const nowMs = now.getTime();
    const yesterday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 1,
      0,
      0,
      0,
      0
    );
    const yesterdayStr = formatDateOnly(yesterday);
    let changed = false;

    habits = habits.map((habit) => {
      let h = { ...habit };

      if (!h.lastEvaluatedDate) {
        h.lastEvaluatedDate = todayStr;
        changed = true;
      }

      if (h.lastEvaluatedDate !== todayStr) {
        // New day: if we didn't complete yesterday, streak is broken
        if (!h.lastCompletedDate || h.lastCompletedDate !== yesterdayStr) {
          h.currentStreak = 0;
        }

        // Reset status to pending for a fresh attempt today
        h.lastEvaluatedDate = todayStr;
        h.status = "pending";
        changed = true;
      }

      const targetToday = parseTargetToday(h.targetTime, now);
      if (h.status === "pending" && nowMs > targetToday.getTime()) {
        // Missed today's habit before marking done
        h.status = "not-continued";
        h.updatedAt = nowMs;
        changed = true;
      }

      return h;
    });

    if (changed) {
      saveHabits();
    }
  }

  function resetForm() {
    form.reset();
    editingHabitId = null;
    submitBtn.textContent = "Add habit";
    cancelEditBtn.hidden = true;
  }

  function populateFormForEdit(habit) {
    editingHabitId = habit.id;
    titleInput.value = habit.title;
    descriptionInput.value = habit.description || "";
    timeInput.value = habit.targetTime;
    submitBtn.textContent = "Save changes";
    cancelEditBtn.hidden = false;
    titleInput.focus();
  }

  function upsertHabitFromForm() {
    const title = titleInput.value.trim();
    if (!title) {
      titleInput.focus();
      return;
    }

    const description = descriptionInput.value.trim();
    const targetTime = timeInput.value;
    if (!targetTime) {
      timeInput.focus();
      return;
    }

    const now = Date.now();
    const todayStr = formatDateOnly(new Date(now));

    if (editingHabitId) {
      const idx = habits.findIndex((h) => h.id === editingHabitId);
      if (idx !== -1) {
        habits[idx] = {
          ...habits[idx],
          title,
          description,
          targetTime,
          updatedAt: now,
        };
      }
    } else {
      const newHabit = {
        id: `${now}-${Math.random().toString(16).slice(2)}`,
        title,
        description,
        targetTime,
        status: "pending",
        lastCompletedDate: null,
        lastEvaluatedDate: todayStr,
        currentStreak: 0,
        longestStreak: 0,
        createdAt: now,
        updatedAt: now,
      };
      habits.unshift(newHabit);
    }

    saveHabits();
    renderHabits();
    resetForm();
  }

  function deleteHabit(id) {
    habits = habits.filter((h) => h.id !== id);
    if (editingHabitId === id) {
      resetForm();
    }
    saveHabits();
    renderHabits();
  }

  function markHabitDoneToday(id) {
    const now = new Date();
    const idx = habits.findIndex((h) => h.id === id);
    if (idx === -1) return;

    const todayStr = formatDateOnly(now);
    const yesterday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 1,
      0,
      0,
      0,
      0
    );
    const yesterdayStr = formatDateOnly(yesterday);

    const existing = habits[idx];
    let nextStreak;
    if (existing.lastCompletedDate === yesterdayStr) {
      nextStreak = (existing.currentStreak || 0) + 1;
    } else if (existing.lastCompletedDate === todayStr) {
      // Already completed today (should normally be disabled), keep streak as is
      nextStreak = existing.currentStreak || 1;
    } else {
      nextStreak = 1;
    }

    const nextLongest = Math.max(existing.longestStreak || 0, nextStreak);

    habits[idx] = {
      ...existing,
      status: "completed",
      lastCompletedDate: todayStr,
      currentStreak: nextStreak,
      longestStreak: nextLongest,
      updatedAt: now.getTime(),
    };
    saveHabits();
    renderHabits();
  }

  function renderSummary(now) {
    if (!habitSummaryEl) return;
    const total = habits.length;
    const completedToday = habits.filter((h) => h.status === "completed").length;
    const pending = habits.filter((h) => h.status === "pending").length;
    const missed = habits.filter((h) => h.status === "not-continued").length;

    const todayStr = formatDateOnly(now);
    habitSummaryEl.textContent = `${total} habits · ${completedToday} completed today · ${pending} pending · ${missed} not continued (${todayStr})`;
  }

  function createHabitCard(habit, now) {
    const card = document.createElement("article");
    card.className = "habit-card";
    card.dataset.habitId = habit.id;

    const header = document.createElement("div");
    header.className = "habit-card-header";

    const titleEl = document.createElement("h3");
    titleEl.className = "task-title";
    titleEl.textContent = habit.title;

    const timeEl = document.createElement("div");
    timeEl.className = "habit-time";
    timeEl.textContent = `Time: ${habit.targetTime}`;

    header.appendChild(titleEl);
    header.appendChild(timeEl);

    const description = document.createElement("p");
    description.className = "task-description";
    description.textContent = habit.description || "No description";

    const statusRow = document.createElement("div");
    statusRow.className = "habit-status-row";

    const statusChip = document.createElement("span");
    statusChip.className = "chip habit-status-chip";
    statusChip.textContent =
      habit.status === "completed"
        ? "Completed today"
        : habit.status === "not-continued"
        ? "Not continued today"
        : "Pending";

    statusChip.classList.add(`habit-status-${habit.status}`);

    const countdownEl = document.createElement("span");
    countdownEl.className = "habit-countdown";
    const nextTarget = getNextTargetDate(habit.targetTime, now);
    const diffMs = nextTarget.getTime() - now.getTime();
    countdownEl.textContent = `Next check in: ${formatCountdown(diffMs)}`;

    statusRow.appendChild(statusChip);
    statusRow.appendChild(countdownEl);

    const streakRow = document.createElement("div");
    streakRow.className = "habit-streak-row";

    const streakText = document.createElement("span");
    streakText.className = "habit-streak";
    const current = habit.currentStreak || 0;
    const best = habit.longestStreak || 0;
    const plural = current === 1 ? "" : "s";
    streakText.textContent = `Streak: ${current} day${plural} (best: ${best})`;

    streakRow.appendChild(streakText);

    const actions = document.createElement("div");
    actions.className = "habit-actions";

    const actionsLeft = document.createElement("div");
    actionsLeft.className = "habit-actions-left";

    const doneBtn = document.createElement("button");
    doneBtn.type = "button";
    doneBtn.textContent = "Done today";
    doneBtn.disabled = habit.status === "completed";
    doneBtn.addEventListener("click", () => markHabitDoneToday(habit.id));

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => populateFormForEdit(habit));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.textContent = "Delete";
    deleteBtn.className = "danger";
    deleteBtn.addEventListener("click", () => deleteHabit(habit.id));

    actionsLeft.appendChild(doneBtn);
    actionsLeft.appendChild(editBtn);
    actionsLeft.appendChild(deleteBtn);

    actions.appendChild(actionsLeft);

    card.appendChild(header);
    card.appendChild(description);
    card.appendChild(statusRow);
    card.appendChild(streakRow);
    card.appendChild(actions);

    return card;
  }

  function renderHabits() {
    const now = new Date();
    applyDailyState(now);

    habitListEl.innerHTML = "";

    habits
      .slice()
      .sort((a, b) => {
        if (a.targetTime !== b.targetTime) {
          return a.targetTime < b.targetTime ? -1 : 1;
        }
        return a.title.localeCompare(b.title);
      })
      .forEach((habit) => {
        habitListEl.appendChild(createHabitCard(habit, now));
      });

    renderSummary(now);
  }

  function attachEventListeners() {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      upsertHabitFromForm();
    });

    cancelEditBtn.addEventListener("click", () => {
      resetForm();
    });
  }

  function init() {
    habits = loadHabits();
    attachEventListeners();
    renderHabits();

    // Keep countdowns and daily state up to date
    window.setInterval(renderHabits, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
