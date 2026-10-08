// Application State
const state = {
  searchQuery: '',
  activeCategory: 'all',
  sortBy: 'newest',
  notes: [],
  categories: []
};

// DOM Elements
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const categoriesContainer = document.getElementById('categories-container');
const sortSelect = document.getElementById('sort-select');
const notesGrid = document.getElementById('notes-grid');
const emptyState = document.getElementById('empty-state');
const emptyTitle = document.getElementById('empty-title');
const resultsCount = document.getElementById('results-count');
const activeQueryBadge = document.getElementById('active-query-badge');
const queryText = document.getElementById('query-text');
const removeQueryBtn = document.getElementById('remove-query-btn');
const resetFiltersBtn = document.getElementById('reset-filters-btn');

// Modal Elements
const noteModal = document.getElementById('note-modal');
const modalBackdrop = document.getElementById('modal-backdrop');
const closeModalBtn = document.getElementById('close-modal');
const cancelModalBtn = document.getElementById('cancel-modal');
const openCreateModalBtn = document.getElementById('open-create-modal');
const noteForm = document.getElementById('note-form');
const modalTitle = document.getElementById('modal-title');
const noteIdInput = document.getElementById('note-id');
const noteTitleInput = document.getElementById('note-title-input');
const noteCategoryInput = document.getElementById('note-category-input');
const noteContentInput = document.getElementById('note-content-input');
const categorySuggestions = document.getElementById('category-suggestions');
const toastEl = document.getElementById('toast');

// Utility: HTML Escaper for safe rendering
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Utility: Regex Escaper
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Utility: Highlight matching search terms
function highlightText(text, query) {
  const safeText = escapeHtml(text);
  if (!query || !query.trim()) return safeText;

  const escapedQuery = escapeRegExp(query.trim());
  const regex = new RegExp(`(${escapedQuery})`, 'gi');
  return safeText.replace(regex, '<mark>$1</mark>');
}

// Utility: Format Date
function formatDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

// Utility: Toast notification
let toastTimeout;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.hidden = true;
  }, 3000);
}

// Fetch distinct categories
async function fetchCategories() {
  try {
    const res = await fetch('/api/categories');
    if (!res.ok) throw new Error('Failed to fetch categories');
    state.categories = await res.json();
    renderCategories();
    updateCategoryDatalist();
  } catch (err) {
    console.error('Error fetching categories:', err);
  }
}

// Render Category Filter Pills
function renderCategories() {
  categoriesContainer.innerHTML = '';

  // "All" pill
  const allBtn = document.createElement('button');
  allBtn.className = `category-pill ${state.activeCategory === 'all' ? 'active' : ''}`;
  allBtn.dataset.category = 'all';
  allBtn.textContent = 'All';
  allBtn.addEventListener('click', () => setCategory('all'));
  categoriesContainer.appendChild(allBtn);

  // Category pills
  state.categories.forEach((cat) => {
    const btn = document.createElement('button');
    btn.className = `category-pill ${state.activeCategory.toLowerCase() === cat.toLowerCase() ? 'active' : ''}`;
    btn.dataset.category = cat;
    btn.textContent = cat;
    btn.addEventListener('click', () => setCategory(cat));
    categoriesContainer.appendChild(btn);
  });
}

// Update modal datalist suggestions
function updateCategoryDatalist() {
  categorySuggestions.innerHTML = '';
  state.categories.forEach((cat) => {
    const option = document.createElement('option');
    option.value = cat;
    categorySuggestions.appendChild(option);
  });
}

// Set active category
function setCategory(category) {
  state.activeCategory = category;
  renderCategories();
  fetchNotes();
}

// Fetch Notes from API
async function fetchNotes() {
  try {
    resultsCount.textContent = 'Searching...';

    const params = new URLSearchParams();
    if (state.searchQuery.trim()) {
      params.append('q', state.searchQuery.trim());
    }
    if (state.activeCategory && state.activeCategory !== 'all') {
      params.append('category', state.activeCategory);
    }
    if (state.sortBy) {
      params.append('sortBy', state.sortBy);
    }

    const res = await fetch(`/api/notes?${params.toString()}`);
    if (!res.ok) throw new Error('Failed to fetch notes');

    const data = await res.json();
    state.notes = data.notes || [];

    renderNotes();
    updateStatusBar();
  } catch (err) {
    console.error('Error fetching notes:', err);
    resultsCount.textContent = 'Error loading notes';
    showToast('Failed to load notes. Check server connection.');
  }
}

// Render Notes Grid
function renderNotes() {
  notesGrid.innerHTML = '';

  if (state.notes.length === 0) {
    notesGrid.hidden = true;
    emptyState.hidden = false;

    if (state.searchQuery) {
      emptyTitle.textContent = `No notes matching "${state.searchQuery}"`;
    } else if (state.activeCategory !== 'all') {
      emptyTitle.textContent = `No notes in "${state.activeCategory}"`;
    } else {
      emptyTitle.textContent = 'No notes yet';
    }
    return;
  }

  notesGrid.hidden = false;
  emptyState.hidden = true;

  state.notes.forEach((note) => {
    const card = document.createElement('div');
    card.className = 'note-card';

    const highlightedTitle = highlightText(note.title, state.searchQuery);
    const highlightedContent = highlightText(note.content, state.searchQuery);
    const highlightedCategory = highlightText(note.category || 'General', state.searchQuery);

    card.innerHTML = `
      <div>
        <div class="note-header">
          <span class="note-category">${highlightedCategory}</span>
        </div>
        <h3 class="note-title">${highlightedTitle}</h3>
        <p class="note-content">${highlightedContent}</p>
      </div>
      <div class="note-footer">
        <span class="note-date">${formatDate(note.createdAt)}</span>
        <div class="note-actions">
          <button class="btn-icon-action btn-edit" title="Edit note" data-id="${note.id}">✏️ Edit</button>
          <button class="btn-icon-action btn-delete" title="Delete note" data-id="${note.id}">🗑️ Delete</button>
        </div>
      </div>
    `;

    // Action button events
    const editBtn = card.querySelector('.btn-edit');
    const deleteBtn = card.querySelector('.btn-delete');

    editBtn.addEventListener('click', () => openEditModal(note));
    deleteBtn.addEventListener('click', () => handleDeleteNote(note.id));

    notesGrid.appendChild(card);
  });
}

// Update Search & Results Status Bar
function updateStatusBar() {
  const count = state.notes.length;
  const countText = count === 1 ? '1 note' : `${count} notes`;

  if (state.searchQuery.trim()) {
    resultsCount.textContent = `Found ${countText}`;
    queryText.textContent = state.searchQuery.trim();
    activeQueryBadge.hidden = false;
    clearSearchBtn.hidden = false;
  } else {
    resultsCount.textContent = `Showing ${countText}`;
    activeQueryBadge.hidden = true;
    clearSearchBtn.hidden = true;
  }
}

// Debounce helper
function debounce(func, delay = 250) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => func(...args), delay);
  };
}

// Search Input Listener
const handleSearchInput = debounce((e) => {
  state.searchQuery = e.target.value;
  fetchNotes();
}, 250);

searchInput.addEventListener('input', (e) => {
  if (e.target.value.trim().length > 0) {
    clearSearchBtn.hidden = false;
  } else {
    clearSearchBtn.hidden = true;
  }
  handleSearchInput(e);
});

// Clear Search button
clearSearchBtn.addEventListener('click', () => {
  searchInput.value = '';
  clearSearchBtn.hidden = true;
  state.searchQuery = '';
  fetchNotes();
  searchInput.focus();
});

// Remove Query badge button
removeQueryBtn.addEventListener('click', () => {
  searchInput.value = '';
  clearSearchBtn.hidden = true;
  state.searchQuery = '';
  fetchNotes();
});

// Reset all filters button
resetFiltersBtn.addEventListener('click', () => {
  searchInput.value = '';
  clearSearchBtn.hidden = true;
  state.searchQuery = '';
  state.activeCategory = 'all';
  renderCategories();
  fetchNotes();
});

// Sort Select Listener
sortSelect.addEventListener('change', (e) => {
  state.sortBy = e.target.value;
  fetchNotes();
});

// Modal Logic
function openCreateModal() {
  modalTitle.textContent = 'Create Note';
  noteIdInput.value = '';
  noteTitleInput.value = '';
  noteCategoryInput.value = state.activeCategory !== 'all' ? state.activeCategory : '';
  noteContentInput.value = '';
  noteModal.hidden = false;
  noteModal.style.display = 'flex';
  noteTitleInput.focus();
}

function openEditModal(note) {
  modalTitle.textContent = 'Edit Note';
  noteIdInput.value = note.id;
  noteTitleInput.value = note.title;
  noteCategoryInput.value = note.category || '';
  noteContentInput.value = note.content;
  noteModal.hidden = false;
  noteModal.style.display = 'flex';
  noteTitleInput.focus();
}

function closeModal() {
  noteModal.hidden = true;
  noteModal.style.display = 'none';
  noteForm.reset();
}

openCreateModalBtn.addEventListener('click', openCreateModal);
closeModalBtn.addEventListener('click', closeModal);
cancelModalBtn.addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', closeModal);

// Close on Escape key press
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && noteModal.style.display !== 'none' && !noteModal.hidden) {
    closeModal();
  }
});

// Handle Form Submission (Create or Update)
noteForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const id = noteIdInput.value;
  const payload = {
    title: noteTitleInput.value.trim(),
    category: noteCategoryInput.value.trim() || 'General',
    content: noteContentInput.value.trim()
  };

  if (!payload.title || !payload.content) {
    showToast('Please fill in both title and content.');
    return;
  }

  try {
    let res;
    if (id) {
      // Update
      res = await fetch(`/api/notes/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } else {
      // Create
      res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    }

    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Failed to save note');
    }

    closeModal();
    showToast(id ? 'Note updated successfully!' : 'Note created successfully!');
    await fetchCategories();
    await fetchNotes();
  } catch (err) {
    console.error('Error saving note:', err);
    showToast(err.message || 'Error saving note');
  }
});

// Delete Note
async function handleDeleteNote(id) {
  if (!confirm('Are you sure you want to delete this note?')) {
    return;
  }

  try {
    const res = await fetch(`/api/notes/${id}`, {
      method: 'DELETE'
    });

    if (!res.ok) throw new Error('Failed to delete note');

    showToast('Note deleted successfully');
    await fetchCategories();
    await fetchNotes();
  } catch (err) {
    console.error('Error deleting note:', err);
    showToast('Failed to delete note');
  }
}

// Initial Boot
async function init() {
  noteModal.style.display = 'none';
  await fetchCategories();
  await fetchNotes();
}

init();
