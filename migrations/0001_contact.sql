CREATE TABLE IF NOT EXISTS shipsite_contact_messages(id INTEGER PRIMARY KEY,email TEXT NOT NULL,message TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,status TEXT NOT NULL DEFAULT 'open',closed_at TEXT);
CREATE INDEX IF NOT EXISTS contact_created ON shipsite_contact_messages(created_at);
CREATE INDEX IF NOT EXISTS contact_closed ON shipsite_contact_messages(status,closed_at);
