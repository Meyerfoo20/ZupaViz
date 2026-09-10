const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;
const dbFile = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbFile, (err) => {
  if (err) console.error('Kunde inte ansluta till SQLite', err.message);
  else console.log('Ansluten till SQLite-databas.');
});

// Initiera tabeller och säkerställ att kolumner finns
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    status TEXT,
    phase TEXT,
    budget REAL,
    summary TEXT,
    updated_at TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER,
    name TEXT,
    section TEXT,
    start_date TEXT,
    end_date TEXT,
    progress INTEGER,
    status TEXT,
    assignee TEXT,
    team TEXT,
    is_milestone INTEGER,
    FOREIGN KEY(project_id) REFERENCES projects(id)
  )`, () => {
    db.run(`ALTER TABLE tasks ADD COLUMN section TEXT`, (err) => {});
    db.run(`ALTER TABLE tasks ADD COLUMN start_date TEXT`, (err) => {});
    db.run(`ALTER TABLE tasks ADD COLUMN end_date TEXT`, (err) => {});
    db.run(`ALTER TABLE tasks ADD COLUMN status TEXT`, (err) => {});
    db.run(`ALTER TABLE tasks ADD COLUMN assignee TEXT`, (err) => {});
  });

  db.run(`CREATE TABLE IF NOT EXISTS resources (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    domain TEXT,
    tribe TEXT,
    team TEXT,
    name TEXT,
    allocation_pct INTEGER
  )`);

  // Skapa endast ett tomt standardprojekt om tabellen är helt tom (inga exempelaktiviteter läggs till)
  db.get("SELECT COUNT(*) as count FROM projects", (err, row) => {
    if (!err && row && row.count === 0) {
      console.log('Skapar standardprojekt utan förinlagda aktiviteter...');
      db.run(`INSERT INTO projects (name, status, phase, budget, summary, updated_at) VALUES 
        ('Digitaliserad Kundportal', 'Green', 'Utveckling', 1500000, 'Ersätter gamla externa system med modern självbetjäning.', '2026-04-24')`);

      db.run(`INSERT INTO resources (domain, tribe, team, name, allocation_pct) VALUES 
        ('Digitalisering', 'E-handel', 'Team Alpha', 'Anna Lind', 100)`);
    }
  });
});

// API Endpoints
app.get('/api/projects', (req, res) => {
  db.all("SELECT * FROM projects", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/projects/:id/tasks', (req, res) => {
  db.all("SELECT * FROM tasks WHERE project_id = ?", [req.params.id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/tasks', (req, res) => {
  const { project_id, name, section, start_date, end_date, status, assignee, team } = req.body;
  
  db.run(`INSERT INTO tasks (project_id, name, section, start_date, end_date, progress, status, assignee, team, is_milestone) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, 0)`,
    [
      project_id || 1, 
      name, 
      section || 'This month', 
      start_date || '2026-09-01', 
      end_date || '2026-09-30', 
      status || 'Working on it', 
      assignee || 'Ej tilldelad', 
      team || 'Team Alpha'
    ],
    function(err) {
      if (err) {
        console.error("Fel vid skapande av aktivitet:", err.message);
        return res.status(500).json({ error: err.message });
      }
      res.json({ id: this.lastID, success: true });
    }
  );
});

app.patch('/api/tasks/:id/status', (req, res) => {
  const { status } = req.body;
  db.run(`UPDATE tasks SET status = ? WHERE id = ?`, [status, req.params.id], function(err) {
    if (err) {
      console.error("Fel vid SQL-uppdatering av status:", err.message);
      return res.status(500).json({ error: err.message });
    }
    res.json({ success: true });
  });
});

app.patch('/api/tasks/:id/assignee', (req, res) => {
  const { assignee } = req.body;
  db.run(`UPDATE tasks SET assignee = ? WHERE id = ?`, [assignee, req.params.id], function(err) {
    if (err) {
      console.error("Fel vid uppdatering av assignee:", err.message);
      return res.status(500).json({ error: err.message });
    }
    res.json({ success: true });
  });
});

app.get('/api/resources', (req, res) => {
  db.all("SELECT * FROM resources", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.listen(PORT, () => console.log(`Backend körs på port ${PORT}`));