CREATE TABLE IF NOT EXISTS UserSettings (id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL CHECK(json_valid(body)));
CREATE TABLE IF NOT EXISTS Category (body TEXT NOT NULL, id TEXT GENERATED ALWAYS AS (body->>'id') STORED NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS Activity (
 body TEXT NOT NULL, id TEXT GENERATED ALWAYS AS (body->>'id') STORED NOT NULL UNIQUE,
 category TEXT GENERATED ALWAYS AS (body->>'category') REFERENCES Category(id),
 CHECK((body->>'start') >= 0 AND (body->>'end') <= 1440 AND (body->>'end') > (body->>'start')));
CREATE TABLE IF NOT EXISTS FocusSession (
 body TEXT NOT NULL, id TEXT GENERATED ALWAYS AS (body->>'id') STORED NOT NULL UNIQUE,
 activity TEXT GENERATED ALWAYS AS (body->>'activity') REFERENCES Activity(id),
 CHECK((body->>'duration') > 0));
CREATE TABLE IF NOT EXISTS GoogleCalendarMapping (
 body TEXT NOT NULL, id TEXT GENERATED ALWAYS AS (body->>'id') STORED NOT NULL UNIQUE,
 calendar TEXT GENERATED ALWAYS AS (body->>'calendar') NOT NULL,
 event TEXT GENERATED ALWAYS AS (body->>'event') NOT NULL, UNIQUE(calendar,event));
CREATE TABLE IF NOT EXISTS SyncState (id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL CHECK(json_valid(body)));
PRAGMA user_version=1;
