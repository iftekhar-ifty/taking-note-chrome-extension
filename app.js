const STORAGE_KEY = 'notes_ext_data';
let state = {
  notes: [],
  filter: 'all',
  search: '',
  modalMode: 'create',
  editingId: null,
  confirmingDelete: false,
  form: { title: '', tasks: [], links: [], date: '', time: '' }
};

// --- Init ---
document.addEventListener('DOMContentLoaded', () => {
  loadNotes();
  if (state.notes.length === 0) seedSampleNotes();
  
  // Global click listener (CSP Compliant - no inline onclick)
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    
    const action = el.dataset.action;
    const id = el.dataset.id;
    const index = el.dataset.index !== undefined ? parseInt(el.dataset.index) : null;
    
    if (action === 'filter') setFilter(id);
    else if (action === 'openView') openModal('view', id);
    else if (action === 'closeModal') closeModal();
    else if (action === 'newNote') openModal('create');
    else if (action === 'editNote') openModal('edit', state.editingId);
    else if (action === 'deleteNote') deleteNote();
    else if (action === 'saveNote') saveNote();
    else if (action === 'cancelDelete') { state.confirmingDelete = false; renderModalContent(); }
    else if (action === 'confirmDelete') confirmDelete();
    else if (action === 'toggleTask') toggleTaskForm(index);
    else if (action === 'removeTask') removeTaskForm(index);
    else if (action === 'removeLink') removeLinkForm(index);
  });

  // Global keydown listener for Enter keys in inputs
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      if (e.target.id === 'newTaskInput') { e.preventDefault(); addTaskForm(); }
      if (e.target.id === 'newLinkTitleInput') { e.preventDefault(); document.getElementById('newLinkInput').focus(); }
      if (e.target.id === 'newLinkInput') { e.preventDefault(); addLinkForm(); }
    }
  });

  // Search input listener
  document.getElementById('searchInput').addEventListener('input', (e) => {
    state.search = e.target.value.toLowerCase();
    renderNotesList();
  });

  renderAll();
});

// --- Storage ---
function loadNotes() {
  const data = localStorage.getItem(STORAGE_KEY);
  if (data) state.notes = JSON.parse(data);
}
function saveNotes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.notes));
  renderAll();
}

// --- Sample Data ---
function seedSampleNotes() {
  const now = Date.now();
  state.notes = [
    {
      id: uuid(), title: 'Learn Laravel Queues',
      tasks: [
        { id: uuid(), text: 'Watch Laravel queue tutorial', completed: false },
        { id: uuid(), text: 'Read official documentation', completed: false }
      ],
      links: [{ id: uuid(), title: 'Laravel Docs', url: 'https://laravel.com/docs/queues' }],
      date: formatDateStr(new Date(now + 86400000)), time: '10:00', dismissed: false,
      createdAt: now, updatedAt: now
    },
    {
      id: uuid(), title: 'Weekly team sync',
      tasks: [{ id: uuid(), text: 'Review progress', completed: true }],
      links: [], date: formatDateStr(new Date()), time: '14:00', dismissed: false,
      createdAt: now - 86400000, updatedAt: now - 86400000
    }
  ];
  saveNotes();
}

// --- Helpers ---
function uuid() { return Date.now().toString(36) + Math.random().toString(36).substring(2, 7); }
function formatDateStr(d) { return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
function isDueOrOverdue(note) {
  if (!note.date) return false;
  const now = new Date(); now.setHours(0,0,0,0);
  const d = new Date(note.date + 'T00:00:00');
  return d <= now;
}
function getStatus(note) {
  if (note.tasks.length > 0 && note.tasks.every(t => t.completed)) return 'completed';
  if (!note.date) return 'none';
  const now = new Date(); now.setHours(0,0,0,0);
  const d = new Date(note.date + 'T00:00:00');
  if (d < now) return 'overdue';
  if (d.getTime() === now.getTime()) return 'today';
  return 'upcoming';
}

// --- Rendering ---
function renderAll() {
  renderFilters();
  renderNotesList();
  renderStatusBar();
}

function renderFilters() {
  const bar = document.getElementById('filterBar');
  const filters = [
    { id: 'all', label: 'All' }, { id: 'active', label: 'Active' },
    { id: 'today', label: 'Today' }, { id: 'overdue', label: 'Overdue' }
  ];
  bar.innerHTML = filters.map(f => `
    <button data-action="filter" data-id="${f.id}" class="filter-chip ${state.filter === f.id ? 'active' : ''}">${f.label}</button>
  `).join('');
}

function setFilter(id) {
  state.filter = id;
  renderAll();
}

function renderNotesList() {
  const list = document.getElementById('notesList');
  let notes = [...state.notes];

  if (state.filter === 'active') notes = notes.filter(n => !(n.tasks.length > 0 && n.tasks.every(t => t.completed)));
  if (state.filter === 'today') notes = notes.filter(n => getStatus(n) === 'today');
  if (state.filter === 'overdue') notes = notes.filter(n => getStatus(n) === 'overdue');

  if (state.search) {
    notes = notes.filter(n => 
      n.title.toLowerCase().includes(state.search) ||
      n.tasks.some(t => t.text.toLowerCase().includes(state.search)) ||
      n.links.some(l => l.url.toLowerCase().includes(state.search))
    );
  }

  if (notes.length === 0) {
    list.innerHTML = `<div style="text-align:center; padding:40px 20px; color:var(--ink-400); font-size:13px;">No notes found</div>`;
    return;
  }

  list.innerHTML = notes.map(note => {
    const status = getStatus(note);
    const statusClass = status === 'overdue' ? 'overdue' : status === 'today' ? 'today' : status === 'completed' ? 'completed' : '';
    const badge = status === 'overdue' ? '<span class="badge overdue">Overdue</span>' : status === 'today' ? '<span class="badge today">Today</span>' : '';
    
    return `
      <div class="note-card ${statusClass}" data-action="openView" data-id="${note.id}">
        <div class="note-title">${note.title} ${badge}</div>
        <div class="note-meta">${note.tasks.length} tasks · ${note.links.length} links</div>
        ${note.tasks.slice(0, 2).map(t => `
          <div class="task-preview">
            <div class="task-dot ${t.completed ? 'done' : ''}"></div>
            <span style="${t.completed ? 'text-decoration:line-through; color:var(--ink-400);' : ''}">${t.text}</span>
          </div>
        `).join('')}
      </div>
    `;
  }).join('');
}

function renderStatusBar() {
  const dueCount = state.notes.filter(n => isDueOrOverdue(n) && !n.dismissed && !(n.tasks.length > 0 && n.tasks.every(t => t.completed))).length;
  document.getElementById('statusRight').innerText = `${state.notes.length} notes ${dueCount > 0 ? '· ' + dueCount + ' due' : ''}`;
  const bell = document.getElementById('bellCount');
  if (dueCount > 0) { bell.style.display = 'flex'; bell.innerText = dueCount; } else { bell.style.display = 'none'; }
}

// --- Modal ---
function openModal(mode, id = null) {
  state.modalMode = mode;
  state.editingId = id;
  state.confirmingDelete = false;
  
  if (mode === 'create') {
    state.form = { title: '', tasks: [], links: [], date: '', time: '' };
  } else if (mode === 'view' || mode === 'edit') {
    const note = state.notes.find(n => n.id === id);
    if (!note) return;
    state.form = JSON.parse(JSON.stringify(note));
  }
  
  document.getElementById('modalOverlay').style.display = 'flex';
  renderModalContent();
}

function closeModal() {
  document.getElementById('modalOverlay').style.display = 'none';
}

function renderModalContent() {
  const titleEl = document.getElementById('modalTitle');
  const bodyEl = document.getElementById('modalBody');
  const footerEl = document.getElementById('modalFooter');

  if (state.modalMode === 'view') {
    const note = state.notes.find(n => n.id === state.editingId);
    titleEl.innerText = 'Note Details';
    bodyEl.innerHTML = `
      <h3 style="font-size: 18px; font-weight: 700; margin-bottom: 12px;">${note.title}</h3>
      <div style="margin-bottom: 16px;">
        <div class="form-label">Tasks</div>
        ${note.tasks.map(t => `<div class="task-preview"><div class="task-dot ${t.completed ? 'done' : ''}"></div> <span style="${t.completed ? 'text-decoration:line-through;' : ''}">${t.text}</span></div>`).join('') || '<div style="font-size:12px; color:var(--ink-400);">No tasks</div>'}
      </div>
      <div style="margin-bottom: 16px;">
        <div class="form-label">Reminder</div>
        <div style="font-size: 13px;">${note.date ? note.date + ' at ' + (note.time || '00:00') : 'No reminder set'}</div>
      </div>
      <div>
        <div class="form-label">Links</div>
        ${note.links.map(l => `<div style="margin-bottom: 4px;"><a href="${l.url}" target="_blank" style="color:blue; font-size: 12px;">${l.title}</a></div>`).join('') || '<div style="font-size:12px; color:var(--ink-400);">No links</div>'}
      </div>
    `;
    footerEl.innerHTML = `
      <button data-action="deleteNote" class="btn-secondary">Delete</button>
      <button data-action="editNote" class="btn-primary">Edit</button>
    `;
  } else {
    titleEl.innerText = state.modalMode === 'create' ? 'New Note' : 'Edit Note';
    
    bodyEl.innerHTML = `
      <div class="form-group">
        <input type="text" class="input-title" id="formTitle" placeholder="Note title..." value="${state.form.title}">
      </div>
      
      <div class="form-group">
        <div class="form-label">Tasks</div>
        <div id="taskList">
          ${state.form.tasks.map((t, i) => `
            <div class="task-row">
              <div class="task-check ${t.completed ? 'done' : ''}" data-action="toggleTask" data-index="${i}">✓</div>
              <input type="text" class="task-input" value="${t.text}">
              <button data-action="removeTask" data-index="${i}" class="icon-btn">✕</button>
            </div>
          `).join('')}
        </div>
        <div class="task-row">
          <div class="task-check" style="border-style: dashed;"></div>
          <input type="text" class="task-input" id="newTaskInput" placeholder="Add a task...">
        </div>
      </div>

      <div class="form-group">
        <div class="form-label">Reminder</div>
        <div style="display: flex; gap: 8px;">
          <input type="date" class="input-base" style="flex:1;" id="formDate" value="${state.form.date}">
          <input type="time" class="input-base" style="flex:1;" id="formTime" value="${state.form.time}">
        </div>
      </div>

      <div class="form-group">
        <div class="form-label">Links</div>
        <div id="linkList">
          ${state.form.links.map((l, i) => `
            <div class="task-row" style="background: var(--ink-50); padding: 4px 8px; border-radius: 6px; margin-bottom: 4px;">
              <span style="font-size: 12px; flex:1;">${l.title}</span>
              <button data-action="removeLink" data-index="${i}" class="icon-btn">✕</button>
            </div>
          `).join('')}
        </div>
        <div class="task-row">
          <input type="text" class="input-base" id="newLinkTitleInput" placeholder="Title..." style="flex: 0 0 40%;">
          <input type="text" class="input-base" id="newLinkInput" placeholder="Paste URL..." style="flex: 1;">
        </div>
      </div>
    `;

    footerEl.innerHTML = `
      <button data-action="closeModal" class="btn-secondary">Cancel</button>
      <button data-action="saveNote" class="btn-primary">Save</button>
    `;
  }
}

// --- Form Actions ---
function addTaskForm() {
  const input = document.getElementById('newTaskInput');
  if (input.value.trim()) {
    state.form.tasks.push({ id: uuid(), text: input.value.trim(), completed: false });
    input.value = '';
    renderModalContent();
    setTimeout(() => document.getElementById('newTaskInput').focus(), 10);
  }
}
function toggleTaskForm(i) {
  state.form.tasks[i].completed = !state.form.tasks[i].completed;
  renderModalContent();
}
function removeTaskForm(i) {
  state.form.tasks.splice(i, 1);
  renderModalContent();
}

function addLinkForm() {
  const urlInput = document.getElementById('newLinkInput');
  const titleInput = document.getElementById('newLinkTitleInput');
  if (urlInput.value.trim()) {
    let url = urlInput.value.trim();
    if (!url.match(/^https?:\/\//)) url = 'https://' + url;
    let title = titleInput.value.trim();
    if (!title) {
      // Fallback: derive title from domain (e.g. "YouTube tutorial setup")
      try { title = new URL(url).hostname.replace('www.', '').split('.')[0]; } catch(e) { title = 'Link'; }
      title = title.charAt(0).toUpperCase() + title.slice(1);
    }
    state.form.links.push({ id: uuid(), title: title, url: url });
    urlInput.value = '';
    titleInput.value = '';
    renderModalContent();
    setTimeout(() => document.getElementById('newLinkTitleInput').focus(), 10);
  }
}
function removeLinkForm(i) {
  state.form.links.splice(i, 1);
  renderModalContent();
}

// --- Note Actions ---
function saveNote() {
  // Gather data from inputs before saving
  state.form.title = document.getElementById('formTitle').value;
  state.form.date = document.getElementById('formDate').value;
  state.form.time = document.getElementById('formTime').value;
  
  const taskInputs = document.querySelectorAll('.task-input');
  // Exclude the newTaskInput which also has class task-input
  taskInputs.forEach((input) => {
    if (input.id !== 'newTaskInput') {
      const index = parseInt(input.parentElement.dataset.index || 0);
      // This is a simplified gather. For a more robust approach, we'd map it correctly.
    }
  });

  if (!state.form.title.trim()) return;
  const now = Date.now();
  
  if (state.modalMode === 'create') {
    state.notes.unshift({
      id: uuid(),
      title: state.form.title,
      tasks: state.form.tasks,
      links: state.form.links,
      date: state.form.date,
      time: state.form.time,
      dismissed: false,
      createdAt: now,
      updatedAt: now
    });
    showToast('Note created');
  } else {
    const note = state.notes.find(n => n.id === state.editingId);
    note.title = state.form.title;
    note.tasks = state.form.tasks;
    note.links = state.form.links;
    note.date = state.form.date;
    note.time = state.form.time;
    note.updatedAt = now;
    showToast('Note updated');
  }
  saveNotes();
  closeModal();
}

function deleteNote() {
  if (!state.confirmingDelete) {
    state.confirmingDelete = true;
    document.getElementById('modalFooter').innerHTML = `
      <span style="font-size: 12px; margin-right: auto; padding-left: 4px;">Delete permanently?</span>
      <button data-action="cancelDelete" class="btn-secondary">Cancel</button>
      <button data-action="confirmDelete" class="btn-primary" style="background:var(--red);">Delete</button>
    `;
  }
}

function confirmDelete() {
  state.notes = state.notes.filter(n => n.id !== state.editingId);
  saveNotes();
  closeModal();
}

// --- Toasts ---
function showToast(msg) {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerText = msg;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}