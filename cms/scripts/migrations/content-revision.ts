import type { Connection, RowDataPacket } from 'mysql2/promise';

/** Legacy editors and maintenance scripts write content directly; the DB must own this fingerprint. */
export async function migrateContentRevision(db: Connection) {
  const [columns] = await db.query<RowDataPacket[]>('SHOW COLUMNS FROM app_content');
  if (!columns.some(column => column.Field === 'content_revision')) {
    await db.query(
      'ALTER TABLE app_content ADD COLUMN content_revision CHAR(64) ' +
      'GENERATED ALWAYS AS (SHA2(content, 256)) STORED',
    );
  }
}
