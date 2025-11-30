# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Project overview

This repository contains a small, self-contained task planning web app built with vanilla HTML, CSS, and JavaScript. There is no build system, package manager, or backend service; everything runs directly in the browser from the three top-level files:

- `index.html` — page structure and static markup for the task form, filters, and task board
- `styles.css` — visual styling (dark theme, layout, responsive behavior)
- `app.js` — all application logic, including state management, persistence, rendering, and event handling

Tasks are stored in `window.localStorage` so that data persists across page reloads on the same browser.

## How to run and develop

There is no build step; the app is a static site.

- **Quick start:** open `index.html` in a modern browser (Chrome, Edge, Firefox, Safari). This is sufficient for basic local development.
- **Using a local HTTP server (recommended for consistent behavior):** from the repository root, run any static file server and open the reported URL in your browser. For example:
  - Using Python (if installed): `python -m http.server 8000`
  - Using Node (if installed): `npx serve .`

**Dev loop:** edit `app.js` and/or `styles.css`, then refresh the browser to see changes.

There is currently **no configured test runner, linter, or bundler** in this repository. If you introduce tooling (e.g., Jest, ESLint, Vite), update this WARP file with the relevant commands.

## Code architecture

All application behavior lives in a single immediately-invoked function expression (IIFE) inside `app.js`. This keeps variables out of the global scope while still allowing direct access to the DOM.

### Data model and persistence

- The main in-memory state is the `tasks` array, where each element is a `Task` object with the following shape:
  - `id: string` — unique identifier generated from a timestamp and random suffix
  - `title: string`
  - `description: string`
  - `dueDate: string | null` — ISO-like date string from the `<input type="date">`, or `null`
  - `priority: "low" | "medium" | "high"`
  - `status: "todo" | "in-progress" | "done"`
  - `createdAt: number` — epoch milliseconds when the task was created
  - `updatedAt: number` — epoch milliseconds when the task was last modified
- Tasks are persisted under the localStorage key `"taskPlanner.tasks.v1"`:
  - `loadTasks()` reads and parses from localStorage, handling malformed data gracefully by returning an empty array.
  - `saveTasks()` serializes the current `tasks` array back to localStorage.
- Timestamps are updated whenever a task is created or modified so that recent edits can be surfaced in the UI.

### Form handling and task lifecycle

The top portion of the UI is a single form used for both creating and editing tasks.

Key pieces:

- `editingTaskId` tracks whether the form is currently editing an existing task or creating a new one.
- `resetForm()` clears all fields, resets select inputs to defaults (`status = "todo"`, `priority = "medium"`), and exits edit mode.
- `populateFormForEdit(task)` fills the form with an existing task's data and switches the UI into "edit" mode (changes submit button label and reveals the cancel button).
- `upsertTaskFromForm()` reads form values and either:
  - updates an existing task (if `editingTaskId` is set), or
  - creates a new task (prepended to the `tasks` array).

After every add/edit operation, `saveTasks()` and `renderBoard()` are called, and then `resetForm()` is invoked to clear edit state.

### Filtering, search, and summary

The middle card in the layout provides filters and search:

- `applyFilters(allTasks)` applies three user-controlled filters:
  - Status filter (`#filter-status`): `all`, `todo`, `in-progress`, or `done`.
  - Priority filter (`#filter-priority`): `all`, `low`, `medium`, or `high`.
  - Text search (`#search-text`): case-insensitive search across task `title` and `description`.
- `renderSummary(allTasks, visibleTasks)` computes and displays aggregate counts:
  - total tasks
  - number currently visible under the active filters
  - counts per status (`todo`, `in-progress`, `done`)

The summary line is rendered into `#task-summary` and updated whenever filters change or the task list is mutated.

### Board rendering and task cards

The bottom section of the layout is a kanban-style board with three columns (`To Do`, `In Progress`, `Done`).

- `renderBoard()` is the main rendering function:
  - Calls `applyFilters(tasks)` to get the subset of tasks to display.
  - Defines the canonical set of columns (`todo`, `in-progress`, `done`).
  - Clears the board container (`#task-board`) and reconstructs each column, including a header with column title and task count.
  - For each column, it filters the visible tasks by status, sorts them, and appends task cards.
- Sorting behavior per column:
  - Tasks with due dates are ordered by ascending due date.
  - If due dates are equal or absent, tasks are ordered by `updatedAt` descending (most recently updated first).
- `createTaskCard(task)` builds an `article.task-card` element representing a single task, including:
  - Title and formatted due date (`formatDate()`; falls back to "No due date" for invalid/missing values).
  - Description (defaults to "No description" when empty).
  - Priority and status chips with CSS-driven coloring.
  - Action buttons (`Edit`, `Delete`) and an inline status `<select>` to move tasks between columns.

Task-level interactions are wired as follows:

- `Edit` button calls `populateFormForEdit(task)` to reuse the main form for modifications.
- `Delete` button calls `deleteTask(id)` to remove the task, clear edit state if necessary, and re-render.
- The inline status dropdown calls `updateTask(id, { status: newStatus })`, which mutates the corresponding task, updates `updatedAt`, saves, and re-renders.

### Initialization and event wiring

All DOM element references are captured once at the top of `app.js`. Event listeners are attached in `attachEventListeners()`:

- The `submit` handler on `#task-form` prevents default form submission and calls `upsertTaskFromForm()`.
- The `click` handler on `#task-cancel-edit-btn` calls `resetForm()`.
- `change` handlers on the status and priority filter selects call `renderBoard()`.
- The `input` handler on the search field schedules a `renderBoard()` call via `window.requestAnimationFrame` for responsive filtering while typing.

`init()` is the entry point:

1. Loads persisted tasks into memory.
2. Attaches all event listeners.
3. Performs the initial board render.

The IIFE checks `document.readyState` to either run `init()` immediately (if the DOM is already loaded) or register a `DOMContentLoaded` handler.

## Notes for future changes

- The app currently assumes a single browser/device per user, with all data stored in localStorage. Introducing multi-user or sync behavior would require a new persistence layer or backend.
- If you split logic out of `app.js` into modules or introduce a bundler, keep the public entry point simple (e.g., a single imported `init` function) and update any references in `index.html`.
- If you add testing or linting tooling, document the exact commands (e.g., test runner, watcher) here so future Warp instances know how to run them.