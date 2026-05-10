'use strict';

class TodoApp {
  constructor() {
    this.todos = [];
    this.nextId = 1;
    this.filter = 'all';
    this.editingId = null;

    this.load();
    this.bindElements();
    this.applyTheme();
    this.bindGlobalEvents();
    this.render();
  }

  // ===== Persistence =====

  load() {
    try {
      const raw = localStorage.getItem('todos_v1');
      if (raw) {
        const data = JSON.parse(raw);
        this.todos = Array.isArray(data.todos) ? data.todos : [];
        this.nextId = Number.isInteger(data.nextId) ? data.nextId : 1;
      }
    } catch {
      this.todos = [];
      this.nextId = 1;
    }
  }

  save() {
    localStorage.setItem('todos_v1', JSON.stringify({ todos: this.todos, nextId: this.nextId }));
  }

  // ===== DOM Binding =====

  bindElements() {
    this.inputEl       = document.getElementById('todo-input');
    this.addBtnEl      = document.getElementById('add-btn');
    this.dueDateEl     = document.getElementById('due-date');
    this.todoListEl    = document.getElementById('todo-list');
    this.emptyStateEl  = document.getElementById('empty-state');
    this.emptyMsgEl    = document.getElementById('empty-message');
    this.countEl       = document.getElementById('todo-count');
    this.clearBtnEl    = document.getElementById('clear-btn');
    this.themeBtnEl    = document.getElementById('theme-btn');
    this.filterTabEls  = document.querySelectorAll('.tab');
  }

  applyTheme() {
    const isDark = localStorage.getItem('theme') === 'dark';
    document.body.classList.toggle('dark', isDark);
    this.updateThemeIcon(isDark);
  }

  updateThemeIcon(isDark) {
    const moon = this.themeBtnEl.querySelector('.icon-moon');
    const sun  = this.themeBtnEl.querySelector('.icon-sun');
    moon.style.display = isDark ? 'none' : '';
    sun.style.display  = isDark ? '' : 'none';
  }

  // ===== Events =====

  bindGlobalEvents() {
    // Add button / Enter key
    this.addBtnEl.addEventListener('click', () => this.addTodo());
    this.inputEl.addEventListener('keydown', e => {
      if (e.key === 'Enter') this.addTodo();
    });

    // Filter tabs
    this.filterTabEls.forEach(tab => {
      tab.addEventListener('click', () => {
        this.filter = tab.dataset.filter;
        this.filterTabEls.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        this.render();
      });
    });

    // Clear completed
    this.clearBtnEl.addEventListener('click', () => {
      this.todos = this.todos.filter(t => !t.completed);
      this.save();
      this.render();
    });

    // Theme toggle
    this.themeBtnEl.addEventListener('click', () => {
      const isDark = document.body.classList.toggle('dark');
      localStorage.setItem('theme', isDark ? 'dark' : 'light');
      this.updateThemeIcon(isDark);
    });

    // Event delegation on list
    this.todoListEl.addEventListener('click', e => this.onListClick(e));
    this.todoListEl.addEventListener('change', e => {
      if (e.target.classList.contains('todo-checkbox')) {
        const id = this.getItemId(e.target);
        if (id !== null) this.toggleTodo(id);
      }
    });
    this.todoListEl.addEventListener('keydown', e => {
      if (e.target.classList.contains('edit-input')) {
        const id = this.getItemId(e.target);
        if (id === null) return;
        if (e.key === 'Enter')  { e.preventDefault(); this.commitEdit(id, e.target.value); }
        if (e.key === 'Escape') { e.preventDefault(); this.cancelEdit(); }
      }
    });
    this.todoListEl.addEventListener('focusout', e => {
      if (e.target.classList.contains('edit-input')) {
        const id = this.getItemId(e.target);
        if (id !== null) this.commitEdit(id, e.target.value);
      }
    });

    // Priority pill visual update (fallback for browsers without :has support)
    document.querySelectorAll('.priority-pills input[type="radio"]').forEach(radio => {
      radio.addEventListener('change', () => {
        document.querySelectorAll('.pill').forEach(p => p.classList.remove('active-pill'));
        if (radio.checked) radio.closest('.pill').classList.add('active-pill');
      });
    });
  }

  onListClick(e) {
    const deleteBtn = e.target.closest('.delete-btn');
    const editBtn   = e.target.closest('.edit-btn');
    const text      = e.target.closest('.todo-text');

    if (deleteBtn) {
      const id = this.getItemId(deleteBtn);
      if (id !== null) this.deleteTodo(id);
    } else if (editBtn) {
      const id = this.getItemId(editBtn);
      if (id !== null) this.startEdit(id);
    }
    // Note: double-click on text is handled via dblclick event
  }

  // ===== CRUD =====

  addTodo() {
    const text = this.inputEl.value.trim();
    if (!text) {
      this.inputEl.focus();
      this.inputEl.classList.add('shake');
      setTimeout(() => this.inputEl.classList.remove('shake'), 400);
      return;
    }

    const priority = (document.querySelector('input[name="priority"]:checked') || {}).value || 'medium';
    const dueDate  = this.dueDateEl.value;

    this.todos.unshift({
      id: this.nextId++,
      text,
      completed: false,
      priority,
      dueDate,
      createdAt: Date.now(),
    });

    this.inputEl.value = '';
    this.dueDateEl.value = '';
    this.save();
    this.render();
    this.inputEl.focus();
  }

  toggleTodo(id) {
    const todo = this.findTodo(id);
    if (!todo) return;
    todo.completed = !todo.completed;
    this.save();
    this.render();
  }

  deleteTodo(id) {
    const item = this.todoListEl.querySelector(`[data-id="${id}"]`);
    if (item) {
      item.classList.add('removing');
      item.addEventListener('animationend', () => {
        this.todos = this.todos.filter(t => t.id !== id);
        this.save();
        this.render();
      }, { once: true });
    } else {
      this.todos = this.todos.filter(t => t.id !== id);
      this.save();
      this.render();
    }
  }

  startEdit(id) {
    if (this.editingId === id) return;
    this.editingId = id;
    this.render();
    const input = this.todoListEl.querySelector('.edit-input');
    if (input) { input.focus(); input.select(); }
  }

  commitEdit(id, value) {
    if (this.editingId !== id) return; // prevent double-fire
    const todo = this.findTodo(id);
    const trimmed = value.trim();
    if (todo && trimmed) todo.text = trimmed;
    this.editingId = null;
    this.save();
    this.render();
  }

  cancelEdit() {
    this.editingId = null;
    this.render();
  }

  // ===== Render =====

  render() {
    const filtered = this.filteredTodos();
    const activeCount    = this.todos.filter(t => !t.completed).length;
    const completedCount = this.todos.filter(t => t.completed).length;

    // Stats
    this.countEl.textContent = `${activeCount} 件の未完了タスク`;
    this.clearBtnEl.style.display = completedCount > 0 ? '' : 'none';

    // Empty state
    if (filtered.length === 0) {
      this.todoListEl.innerHTML = '';
      this.emptyStateEl.style.display = '';
      this.emptyMsgEl.textContent = this.todos.length === 0
        ? 'タスクはありません'
        : this.filter === 'active'    ? '未完了のタスクはありません'
        : this.filter === 'completed' ? '完了済みのタスクはありません'
        : 'タスクはありません';
      return;
    }

    this.emptyStateEl.style.display = 'none';
    this.todoListEl.innerHTML = filtered.map(todo => this.renderItem(todo)).join('');

    // After innerHTML, set edit input value safely (avoids XSS via attribute)
    if (this.editingId !== null) {
      const input = this.todoListEl.querySelector('.edit-input');
      const todo  = this.findTodo(this.editingId);
      if (input && todo) input.value = todo.text;
    }
  }

  renderItem(todo) {
    const isEditing   = this.editingId === todo.id;
    const completedCls = todo.completed ? ' completed' : '';
    const priorityLabels = { low: '低', medium: '中', high: '高' };
    const dateHtml = todo.dueDate ? this.renderDate(todo.dueDate, todo.completed) : '';

    const textSection = isEditing
      ? `<input class="edit-input" type="text" aria-label="タスク編集" maxlength="200" />`
      : `<span class="todo-text" title="ダブルクリックで編集">${this.esc(todo.text)}</span>`;

    const editBtnHtml = isEditing ? '' : `
      <button class="action-btn edit-btn" data-id="${todo.id}" aria-label="編集">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
        </svg>
      </button>`;

    return `
      <li class="todo-item${completedCls}" data-id="${todo.id}" role="listitem">
        <div class="todo-left">
          <input type="checkbox" class="todo-checkbox" ${todo.completed ? 'checked' : ''} aria-label="完了にする" />
          <span class="priority-badge badge-${todo.priority}" aria-label="優先度: ${priorityLabels[todo.priority]}">${priorityLabels[todo.priority]}</span>
        </div>
        <div class="todo-content">
          ${textSection}
          ${dateHtml}
        </div>
        <div class="todo-actions">
          ${editBtnHtml}
          <button class="action-btn delete-btn" data-id="${todo.id}" aria-label="削除">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
              <path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
            </svg>
          </button>
        </div>
      </li>`;
  }

  renderDate(dateStr, completed) {
    if (completed) {
      return `<div class="todo-date-display"><span class="date-normal">${dateStr}</span></div>`;
    }
    const target = new Date(dateStr + 'T00:00:00');
    const today  = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.round((target - today) / 86400000);

    let cls, label;
    if (diff < 0)      { cls = 'date-overdue'; label = `${Math.abs(diff)}日超過`; }
    else if (diff === 0) { cls = 'date-today';   label = '今日'; }
    else if (diff === 1) { cls = 'date-soon';    label = '明日'; }
    else if (diff <= 3)  { cls = 'date-soon';    label = `${diff}日後`; }
    else                 { cls = 'date-normal';  label = dateStr; }

    const icon = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`;
    return `<div class="todo-date-display">${icon}<span class="${cls}">${label}</span></div>`;
  }

  // ===== Helpers =====

  filteredTodos() {
    if (this.filter === 'active')    return this.todos.filter(t => !t.completed);
    if (this.filter === 'completed') return this.todos.filter(t => t.completed);
    return this.todos;
  }

  findTodo(id) {
    return this.todos.find(t => t.id === id) ?? null;
  }

  getItemId(el) {
    const item = el.closest('[data-id]');
    if (!item) return null;
    const id = parseInt(item.dataset.id, 10);
    return isNaN(id) ? null : id;
  }

  // Safe HTML escaping
  esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

// ===== Shake animation =====
const style = document.createElement('style');
style.textContent = `
  @keyframes shake {
    0%,100%{transform:translateX(0)}
    20%{transform:translateX(-6px)}
    40%{transform:translateX(6px)}
    60%{transform:translateX(-4px)}
    80%{transform:translateX(4px)}
  }
  .shake { animation: shake 0.4s ease; }
`;
document.head.appendChild(style);

document.addEventListener('DOMContentLoaded', () => { new TodoApp(); });
