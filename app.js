(function () {
  const STORAGE_KEY = "taskPlanner.tasks.v1";

  /** @typedef {"low"|"medium"|"high"} Priority */
  /** @typedef {"todo"|"in-progress"|"done"} Status */

  /**
   * @typedef Task
   * @property {string} id
   * @property {string} title
   * @property {string} description
   * @property {string | null} dueDate ISO date string or null
   * @property {Priority} priority
   * @property {Status} status
   * @property {number} createdAt
   * @property {number} updatedAt
   */

  /** @type {Task[]} */
  let tasks = [];
  let editingTaskId = null;

  const form = document.getElementById("task-form");
  const titleInput = document.getElementById("task-title");
  const descriptionInput = document.getElementById("task-description");
  const dueDateInput = document.getElementById("task-due-date");
  const prioritySelect = document.getElementById("task-priority");
  const statusSelect = document.getElementById("task-status");
  const submitBtn = document.getElementById("task-submit-btn");
  const cancelEditBtn = document.getElementById("task-cancel-edit-btn");

  const filterStatusSelect = document.getElementById("filter-status");
  const filterPrioritySelect = document.getElementById("filter-priority");
  const searchInput = document.getElementById("search-text");
  const taskSummary = document.getElementById("task-summary");
  const boardEl = document.getElementById("task-board");

  function loadTasks() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed;
    } catch (err) {
      console.error("Failed to parse tasks from localStorage", err);
      return [];
    }
  }

  function saveTasks() {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }

  function formatDate(iso) {
    if (!iso) return "No due date";
    const d = new Date(iso + "T00:00:00");
    if (Number.isNaN(d.getTime())) return "No due date";
    return d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  function resetForm() {
    form.reset();
    editingTaskId = null;
    submitBtn.textContent = "Add task";
    cancelEditBtn.hidden = true;
    statusSelect.value = "todo";
    prioritySelect.value = "medium";
  }

  function populateFormForEdit(task) {
    editingTaskId = task.id;
    titleInput.value = task.title;
    descriptionInput.value = task.description || "";
    dueDateInput.value = task.dueDate || "";
    prioritySelect.value = task.priority;
    statusSelect.value = task.status;
    submitBtn.textContent = "Save changes";
    cancelEditBtn.hidden = false;
    titleInput.focus();
  }

  function applyFilters(allTasks) {
    const statusFilter = filterStatusSelect.value;
    const priorityFilter = filterPrioritySelect.value;
    const query = searchInput.value.trim().toLowerCase();

    return allTasks.filter((task) => {
      if (statusFilter !== "all" && task.status !== statusFilter) return false;
      if (priorityFilter !== "all" && task.priority !== priorityFilter)
        return false;
      if (!query) return true;
      const haystack = `${task.title} ${task.description}`.toLowerCase();
      return haystack.includes(query);
    });
  }

  function renderSummary(allTasks, visibleTasks) {
    const total = allTasks.length;
    const visible = visibleTasks.length;
    const doneCount = allTasks.filter((t) => t.status === "done").length;
    const todoCount = allTasks.filter((t) => t.status === "todo").length;
    const inProgressCount = allTasks.filter((t) => t.status === "in-progress").length;

    taskSummary.textContent = `${visible}/${total} tasks shown · ${todoCount} to do · ${inProgressCount} in progress · ${doneCount} done`;
  }

  function renderBoard() {
    const filtered = applyFilters(tasks);
    renderSummary(tasks, filtered);

    const columns = [
      { id: "todo", title: "To Do" },
      { id: "in-progress", title: "In Progress" },
      { id: "done", title: "Done" },
    ];

    boardEl.innerHTML = "";

    columns.forEach((column) => {
      const columnTasks = filtered.filter((t) => t.status === column.id);

      const colEl = document.createElement("div");
      colEl.className = "task-column";

      const headerEl = document.createElement("div");
      headerEl.className = "task-column-header";

      const titleEl = document.createElement("div");
      titleEl.className = "task-column-title";
      titleEl.textContent = column.title;

      const countEl = document.createElement("div");
      countEl.className = "task-column-count";
      countEl.textContent = `${columnTasks.length}`;

      headerEl.appendChild(titleEl);
      headerEl.appendChild(countEl);

      const listEl = document.createElement("div");
      listEl.className = "task-list";

      columnTasks
        .slice()
        .sort((a, b) => {
          if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
            return a.dueDate < b.dueDate ? -1 : 1;
          }
          return b.updatedAt - a.updatedAt;
        })
        .forEach((task) => {
          listEl.appendChild(createTaskCard(task));
        });

      colEl.appendChild(headerEl);
      colEl.appendChild(listEl);
      boardEl.appendChild(colEl);
    });
  }

  function createTaskCard(task) {
    const card = document.createElement("article");
    card.className = "task-card";
    card.dataset.taskId = task.id;

    const header = document.createElement("div");
    header.className = "task-card-header";

    const title = document.createElement("h3");
    title.className = "task-title";
    title.textContent = task.title;

    const meta = document.createElement("div");
    meta.className = "task-meta";
    meta.textContent = formatDate(task.dueDate);

    header.appendChild(title);
    header.appendChild(meta);

    const description = document.createElement("p");
    description.className = "task-description";
    description.textContent = task.description || "No description";

    const chipRow = document.createElement("div");
    chipRow.className = "chip-row";

    const prioChip = document.createElement("span");
    prioChip.className = `chip prio-${task.priority}`;
    prioChip.textContent = `Priority: ${task.priority}`;

    const statusChip = document.createElement("span");
    statusChip.className = `chip status-${task.status}`;
    statusChip.textContent = task.status === "done" ? "Completed" : "Active";

    chipRow.appendChild(prioChip);
    chipRow.appendChild(statusChip);

    const actions = document.createElement("div");
    actions.className = "task-actions";

    const actionsLeft = document.createElement("div");
    actionsLeft.className = "task-actions-left";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => populateFormForEdit(task));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.textContent = "Delete";
    deleteBtn.className = "danger";
    deleteBtn.addEventListener("click", () => deleteTask(task.id));

    actionsLeft.appendChild(editBtn);
    actionsLeft.appendChild(deleteBtn);

    const actionsRight = document.createElement("div");
    actionsRight.className = "task-actions-right";

    const statusSelectEl = document.createElement("select");
    statusSelectEl.className = "task-status-select";

    [
      { value: "todo", label: "To Do" },
      { value: "in-progress", label: "In Progress" },
      { value: "done", label: "Done" },
    ].forEach((opt) => {
      const optionEl = document.createElement("option");
      optionEl.value = opt.value;
      optionEl.textContent = opt.label;
      if (opt.value === task.status) optionEl.selected = true;
      statusSelectEl.appendChild(optionEl);
    });

    statusSelectEl.addEventListener("change", (e) => {
      const newStatus = e.target.value;
      updateTask(task.id, { status: newStatus });
    });

    actionsRight.appendChild(statusSelectEl);

    actions.appendChild(actionsLeft);
    actions.appendChild(actionsRight);

    card.appendChild(header);
    card.appendChild(description);
    card.appendChild(chipRow);
    card.appendChild(actions);

    return card;
  }

  function upsertTaskFromForm() {
    const title = titleInput.value.trim();
    if (!title) {
      titleInput.focus();
      return;
    }

    const description = descriptionInput.value.trim();
    const dueDate = dueDateInput.value || null;
    const priority = /** @type {Priority} */ (prioritySelect.value || "medium");
    const status = /** @type {Status} */ (statusSelect.value || "todo");

    const now = Date.now();

    if (editingTaskId) {
      const idx = tasks.findIndex((t) => t.id === editingTaskId);
      if (idx !== -1) {
        tasks[idx] = {
          ...tasks[idx],
          title,
          description,
          dueDate,
          priority,
          status,
          updatedAt: now,
        };
      }
    } else {
      const newTask = {
        id: `${now}-${Math.random().toString(16).slice(2)}`,
        title,
        description,
        dueDate,
        priority,
        status,
        createdAt: now,
        updatedAt: now,
      };
      tasks.unshift(newTask);
    }

    saveTasks();
    renderBoard();
    resetForm();
  }

  function deleteTask(id) {
    tasks = tasks.filter((t) => t.id !== id);
    if (editingTaskId === id) {
      resetForm();
    }
    saveTasks();
    renderBoard();
  }

  function updateTask(id, patch) {
    const idx = tasks.findIndex((t) => t.id === id);
    if (idx === -1) return;
    tasks[idx] = { ...tasks[idx], ...patch, updatedAt: Date.now() };
    saveTasks();
    renderBoard();
  }

  function attachEventListeners() {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      upsertTaskFromForm();
    });

    cancelEditBtn.addEventListener("click", () => {
      resetForm();
    });

    [filterStatusSelect, filterPrioritySelect].forEach((el) => {
      el.addEventListener("change", renderBoard);
    });

    searchInput.addEventListener("input", () => {
      window.requestAnimationFrame(renderBoard);
    });
  }

  function init() {
    tasks = loadTasks();
    attachEventListeners();
    renderBoard();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
