CREATE TABLE IF NOT EXISTS categories (
 id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 90),
 prefix TEXT NOT NULL CHECK(length(prefix) BETWEEN 1 AND 10 AND prefix NOT GLOB '*[^A-Z0-9]*'),
 icon TEXT NOT NULL, active INTEGER NOT NULL CHECK(active IN (0,1)),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, edit_id TEXT NOT NULL,
 rev INTEGER NOT NULL DEFAULT 0, sync_status TEXT NOT NULL DEFAULT 'pending'
);
CREATE TABLE IF NOT EXISTS destination_devices (
 id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 90),
 description TEXT NOT NULL, active INTEGER NOT NULL CHECK(active IN (0,1)),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL,edit_id TEXT NOT NULL,
 rev INTEGER NOT NULL DEFAULT 0, sync_status TEXT NOT NULL DEFAULT 'pending'
);
CREATE TABLE IF NOT EXISTS registrations (
 id TEXT PRIMARY KEY NOT NULL, category_id TEXT NOT NULL REFERENCES categories(id),
 destination_device_id TEXT REFERENCES destination_devices(id), brand TEXT NOT NULL, model TEXT NOT NULL,
 barcode TEXT NOT NULL CHECK(length(barcode) BETWEEN 1 AND 4096), barcode_format TEXT NOT NULL,
 generated_serial TEXT NOT NULL UNIQUE, image_url TEXT, observations TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('Registrado','En uso','En reparación','De baja')),
 sync_status TEXT NOT NULL CHECK(sync_status IN ('pending','synced','conflict')),
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT,
 edit_id TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS by_code ON registrations(barcode,deleted_at,created_at DESC);
CREATE INDEX IF NOT EXISTS by_date ON registrations(deleted_at,created_at DESC);
CREATE INDEX IF NOT EXISTS by_type ON registrations(category_id,created_at DESC);
CREATE INDEX IF NOT EXISTS by_destination ON registrations(destination_device_id);
CREATE INDEX IF NOT EXISTS by_sync ON registrations(sync_status);
CREATE TRIGGER IF NOT EXISTS keep_identity BEFORE UPDATE ON registrations
 WHEN NEW.generated_serial<>OLD.generated_serial OR NEW.barcode<>OLD.barcode OR NEW.category_id<>OLD.category_id
 OR NEW.id<>OLD.id OR NEW.barcode_format<>OLD.barcode_format
 BEGIN SELECT RAISE(ABORT,'immutable identity'); END;
CREATE TABLE IF NOT EXISTS serial_sequences (
 id TEXT PRIMARY KEY,category_id TEXT REFERENCES categories(id),year INTEGER NOT NULL,
 last_number INTEGER NOT NULL CHECK(last_number>=0),range_end INTEGER, CHECK(last_number<=range_end)
);
CREATE TABLE IF NOT EXISTS settings (
 id INTEGER PRIMARY KEY CHECK(id=1),serial_format TEXT NOT NULL DEFAULT 'P-Y-N',
 serial_length INTEGER NOT NULL DEFAULT 6 CHECK(serial_length BETWEEN 4 AND 12),
 sound_enabled INTEGER NOT NULL DEFAULT 0, vibration_enabled INTEGER NOT NULL DEFAULT 1,
 automatic_save INTEGER NOT NULL DEFAULT 1, save_photographs INTEGER NOT NULL DEFAULT 0,
 dark_mode INTEGER NOT NULL DEFAULT 0, auto_sync INTEGER NOT NULL DEFAULT 1
);
INSERT OR IGNORE INTO settings(id) VALUES (1);
CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS conflicts (kind TEXT NOT NULL,id TEXT NOT NULL,server TEXT NOT NULL, PRIMARY KEY(kind,id));
PRAGMA user_version=1;
