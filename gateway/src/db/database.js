const Database = require('better-sqlite3')
const path = require('path')
const fs = require('fs')
require('dotenv').config()

const dbPath = process.env.DB_PATH || './database/wildwatch.db'

// Ensure directory exists
const dbDir = path.dirname(dbPath)
if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true })
}

const db = new Database(dbPath)

// Enable WAL mode for better performance
// WAL = Write-Ahead Logging — allows reads and writes to happen
// simultaneously without blocking each other
db.pragma('journal_mode = WAL')

const initialise = () => {
    db.exec(`
    CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY,
      description TEXT,
      image_path TEXT,
      location_text TEXT,
      location_lat REAL,
      location_lng REAL,
      incident_type TEXT NOT NULL,
      urgency TEXT NOT NULL,
      anonymous INTEGER DEFAULT 0,
      wants_updates INTEGER DEFAULT 0,
      reporter_name TEXT,
      reporter_email TEXT,
      status TEXT DEFAULT 'REPORTED',
      ai_text_label TEXT,
      ai_text_confidence REAL,
      ai_species_label TEXT,
      ai_species_confidence REAL,
      ai_advisory TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      incident_id TEXT NOT NULL,
      old_status TEXT,
      new_status TEXT NOT NULL,
      changed_by TEXT DEFAULT 'system',
      changed_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (incident_id) REFERENCES incidents(id)
    );

    CREATE TABLE IF NOT EXISTS ai_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      incident_id TEXT NOT NULL,
      model_used TEXT NOT NULL,
      input_text TEXT,
      output TEXT,
      confidence REAL,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (incident_id) REFERENCES incidents(id)
    );

    CREATE TABLE IF NOT EXISTS failed_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel TEXT NOT NULL,
      payload TEXT NOT NULL,
      error TEXT,
      retry_count INTEGER DEFAULT 0,
      status TEXT DEFAULT 'PENDING',
      created_at TEXT DEFAULT (datetime('now')),
      last_attempted_at TEXT
    );
  `)

    console.log('Database initialised successfully')
}

module.exports = { db, initialise }