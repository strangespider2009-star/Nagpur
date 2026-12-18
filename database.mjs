import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function database(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
  if (!db.prepare('PRAGMA user_version').get().user_version) {
    db.exec('BEGIN IMMEDIATE');
    db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
    db.exec('PRAGMA user_version = 1; COMMIT;');
  }
  return {
    async read([sql, ...params]) {
      return db.prepare(sql).all(...params);
    },
    async write(queries) {
      db.exec('BEGIN IMMEDIATE');
      try {
        let changes = 0;
        for (const [sql, ...params] of queries)
          changes += Number(db.prepare(sql).run(...params).changes);
        db.exec('COMMIT');
        return changes;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    close() {
      db.close();
    },
  };
}
