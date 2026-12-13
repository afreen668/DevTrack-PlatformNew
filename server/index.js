import express from 'express';
import cors from 'cors';
import path from 'path';
import db from './db.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const getBug = (id) => db.prepare('SELECT * FROM bugs WHERE id = ?').get(id);

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare('SELECT id, name, email, role FROM users WHERE email = ? AND password = ?').get(email, password);

  if (user) {
    res.json({ success: true, user });
  } else {
    res.status(401).json({ success: false, message: 'Invalid credentials' });
  }
});

app.get('/api/bugs', (req, res) => {
  const bugs = db.prepare('SELECT * FROM bugs ORDER BY createdAt DESC').all();
  res.json(bugs);
});

app.post('/api/bugs', (req, res) => {
  const { title, area, severity, description, reproSteps, qaScreenshot, reportedBy } = req.body;
  const count = db.prepare('SELECT COUNT(*) as count FROM bugs').get().count;
  const id = `BUG-${101 + count}`;

  db.prepare(`
    INSERT INTO bugs (id, title, area, reportedBy, assignedTo, status, severity, description, reproSteps, qaScreenshot)
    VALUES (?, ?, ?, ?, 'Developer', 'Open', ?, ?, ?, ?)
  `).run(id, title, area, reportedBy || 'QA Tester', severity, description, reproSteps, qaScreenshot);

  res.json(getBug(id));
});

app.put('/api/bugs/:id/fix', (req, res) => {
  const { id } = req.params;
  const { devNotes, devFixScreenshot } = req.body;

  db.prepare(`
    UPDATE bugs
    SET status = 'Fix Pending', devNotes = ?, devFixScreenshot = ?
    WHERE id = ?
  `).run(devNotes, devFixScreenshot, id);

  res.json(getBug(id));
});

app.put('/api/bugs/:id/approve', (req, res) => {
  const { id } = req.params;
  db.prepare("UPDATE bugs SET status = 'Resolved' WHERE id = ?").run(id);
  res.json(getBug(id));
});

app.put('/api/bugs/:id/reopen', (req, res) => {
  const { id } = req.params;
  const { qaReopenNotes } = req.body;
  db.prepare("UPDATE bugs SET status = 'Reopened', qaReopenNotes = ? WHERE id = ?").run(qaReopenNotes, id);
  res.json(getBug(id));
});

// Unknown API routes
app.use('/api', (req, res) => res.status(404).json({ message: 'Not found' }));

// Serve the built frontend (must stay below the API routes)
const dist = path.join(process.cwd(), 'dist');
app.use(express.static(dist));
app.use((req, res) => res.sendFile(path.join(dist, 'index.html')));

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});
