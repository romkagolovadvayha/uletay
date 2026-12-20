import './load-env';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { hashPassword } from '../src/lib/auth';
import { schemaForDatabase } from './database-schema';
import { migrateAdminAccess } from './migrations/admin-access';
import { migrateContentRevision } from './migrations/content-revision';

async function main() {
  const dbHost = process.env.DB_HOST || '127.0.0.1';
  const dbName = process.env.DB_NAME || 'uletay';
  const dbUser = process.env.DB_USER || 'root';
  const dbPass = process.env.DB_PASS || '';
  const adminUser = process.env.ADMIN_USER || 'admin';
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword || adminPassword.length < 12) throw new Error('ADMIN_PASSWORD must contain at least 12 characters');
  const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || '../uploads');

  const root = await mysql.createConnection({
    host: dbHost,
    port: Number(process.env.DB_PORT || 3306),
    user: dbUser,
    password: dbPass,
    multipleStatements: true,
  });

  const schema = await schemaForDatabase(dbName);
  await root.query(schema);
  await root.end();

  const pool = await mysql.createConnection({
    host: dbHost,
    port: Number(process.env.DB_PORT || 3306),
    database: dbName,
    user: dbUser,
    password: dbPass,
  });

  await migrateAdminAccess(pool);
  await migrateContentRevision(pool);

  const [rows] = await pool.query('SELECT id FROM app_content WHERE id = 1 LIMIT 1');
  const hasContent = Array.isArray(rows) && rows.length > 0;

  if (!hasContent) {
    const seedPath = path.join(__dirname, '..', 'seed', 'content.json');
    const seed = await readFile(seedPath, 'utf8');
    await pool.query('INSERT INTO app_content (id, content) VALUES (1, ?)', [seed]);
    console.log('Seeded app_content from cms/seed/content.json');
  } else {
    console.log('app_content already exists — skipped seed (admin data preserved)');
  }

  const passwordHash = await hashPassword(adminPassword);
  await pool.query(
    `INSERT INTO admin_users (username, password_hash) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), is_active = TRUE`,
    [adminUser, passwordHash],
  );
  await pool.query('DELETE FROM admin_sessions WHERE user_id IN (SELECT id FROM admin_users WHERE username = ?)', [adminUser]);

  await mkdir(path.join(uploadDir, 'images'), { recursive: true });
  await pool.end();

  console.log('OK');
  console.log(`Database: ${dbName}`);
  console.log(`Admin: ${adminUser} (password configured)`);
  console.log('API: /api/data');
  console.log('Admin: /admin');
}

main().catch((error) => {
  console.error('Install failed:', error);
  process.exit(1);
});
