import express from 'express';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.join(__dirname, 'notes.json');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Helper to read notes
async function readNotes() {
  try {
    const data = await fs.readFile(DATA_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

// Helper to write notes
async function writeNotes(notes) {
  await fs.writeFile(DATA_FILE, JSON.stringify(notes, null, 2), 'utf-8');
}

// GET /api/categories - Get distinct list of categories
app.get('/api/categories', async (req, res) => {
  try {
    const notes = await readNotes();
    const map = new Map();
    for (const n of notes) {
      if (n.category && n.category.trim()) {
        const cat = n.category.trim();
        const lower = cat.toLowerCase();
        if (!map.has(lower)) {
          map.set(lower, cat.charAt(0).toUpperCase() + cat.slice(1));
        }
      }
    }
    const categories = Array.from(map.values()).sort();
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve categories' });
  }
});

// GET /api/notes - Search, filter, and sort notes
app.get('/api/notes', async (req, res) => {
  try {
    const { q, search, category, sortBy } = req.query;
    const searchTerm = (q || search || '').toString().trim().toLowerCase();

    let notes = await readNotes();

    // Keyword search filter across title, content, and category
    if (searchTerm) {
      notes = notes.filter((note) => {
        const titleMatch = (note.title || '').toLowerCase().includes(searchTerm);
        const contentMatch = (note.content || '').toLowerCase().includes(searchTerm);
        const categoryMatch = (note.category || '').toLowerCase().includes(searchTerm);
        return titleMatch || contentMatch || categoryMatch;
      });
    }

    // Category filter
    if (category && category.toLowerCase() !== 'all') {
      notes = notes.filter(
        (note) => (note.category || '').toLowerCase() === category.toLowerCase()
      );
    }

    // Sorting
    if (sortBy === 'oldest') {
      notes.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    } else if (sortBy === 'title') {
      notes.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    } else {
      // Default: newest first
      notes.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    res.json({
      total: notes.length,
      query: searchTerm,
      category: category || 'all',
      notes
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve notes' });
  }
});

// GET /api/notes/:id - Get a single note by ID
app.get('/api/notes/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const notes = await readNotes();
    const note = notes.find((n) => n.id === id);

    if (!note) {
      return res.status(404).json({ error: `Note with id ${id} not found` });
    }

    res.json(note);
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve note' });
  }
});

// POST /api/notes - Create a new note
app.post('/api/notes', async (req, res) => {
  try {
    const { title, content, category } = req.body;

    if (!title || !title.trim() || !content || !content.trim()) {
      return res.status(400).json({
        error: 'Title and content are required'
      });
    }

    const notes = await readNotes();
    const newId = notes.length > 0 ? Math.max(...notes.map((n) => n.id)) + 1 : 1;
    const now = new Date().toISOString();

    const newNote = {
      id: newId,
      title: title.trim(),
      content: content.trim(),
      category: (category && category.trim()) || 'General',
      createdAt: now,
      updatedAt: now
    };

    notes.push(newNote);
    await writeNotes(notes);

    res.status(201).json(newNote);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create note' });
  }
});

// PUT /api/notes/:id - Update an existing note
app.put('/api/notes/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { title, content, category } = req.body;

    const notes = await readNotes();
    const noteIndex = notes.findIndex((n) => n.id === id);

    if (noteIndex === -1) {
      return res.status(404).json({ error: `Note with id ${id} not found` });
    }

    const existing = notes[noteIndex];

    const updatedNote = {
      ...existing,
      title: title !== undefined ? title.trim() : existing.title,
      content: content !== undefined ? content.trim() : existing.content,
      category: category !== undefined ? category.trim() : existing.category,
      updatedAt: new Date().toISOString()
    };

    if (!updatedNote.title || !updatedNote.content) {
      return res.status(400).json({ error: 'Title and content cannot be empty' });
    }

    notes[noteIndex] = updatedNote;
    await writeNotes(notes);

    res.json(updatedNote);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update note' });
  }
});

// DELETE /api/notes/:id - Delete a note by ID
app.delete('/api/notes/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const notes = await readNotes();
    const noteIndex = notes.findIndex((n) => n.id === id);

    if (noteIndex === -1) {
      return res.status(404).json({ error: `Note with id ${id} not found` });
    }

    const deleted = notes.splice(noteIndex, 1)[0];
    await writeNotes(notes);

    res.json({
      message: 'Note deleted successfully',
      deletedNote: deleted
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete note' });
  }
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`Notes Search Server running on http://localhost:${PORT}`);
});

export { app, server };

