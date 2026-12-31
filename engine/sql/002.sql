ALTER TABLE registrations ADD COLUMN manufacturer_serial TEXT CHECK(manufacturer_serial IS NULL OR length(trim(manufacturer_serial)) BETWEEN 1 AND 100);
CREATE UNIQUE INDEX by_manufacturer ON registrations(upper(trim(manufacturer_serial))) WHERE manufacturer_serial IS NOT NULL;
ALTER TABLE settings ADD COLUMN company TEXT NOT NULL DEFAULT '';
ALTER TABLE settings ADD COLUMN serial_year INTEGER;
ALTER TABLE settings ADD COLUMN continuous INTEGER NOT NULL DEFAULT 0;
ALTER TABLE settings ADD COLUMN first_number INTEGER NOT NULL DEFAULT 1;
CREATE TABLE duplicate_attempts (created_at TEXT NOT NULL, category_id TEXT NOT NULL REFERENCES categories(id));
CREATE INDEX duplicate_dates ON duplicate_attempts(created_at);
PRAGMA user_version=2;
