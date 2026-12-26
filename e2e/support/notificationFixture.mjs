// Local notification history for disposable E2E recipients only.
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const apiRoot = resolve(process.cwd(), '../clubinhonib-api');
const requireApi = createRequire(resolve(apiRoot, 'package.json'));
const { parse } = requireApi('dotenv');
const mysql = requireApi('mysql2/promise');
const env = parse(await readFile(resolve(apiRoot, 'env/local.env')));
if (!['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST))
  throw new Error('Notification fixtures require a local database');
const input = JSON.parse(process.argv[2]);
const connection = await mysql.createConnection({
  host: env.DB_HOST,
  port: Number(env.DB_PORT ?? 3306),
  user: env.DB_USERNAME,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
});
try {
  if (
    ![12, 112].includes(input.count) ||
    !/^e2e\.notif\.(admin|teacher|coordinator)\.[\w.-]+@teste\.clubinhonib\.com$/.test(input.email)
  )
    throw new Error('Invalid local fixture');
  await connection.beginTransaction();
  const [rows] = await connection.execute(
    `SELECT c.mediaId,c.authorId,c.moderationReason,c.moderatedById
    FROM feed_photo_comments c JOIN users u ON u.id=c.authorId
    JOIN feed_photo_comment_notifications n ON n.commentId=c.id AND n.recipientId=u.id
    WHERE c.id=? AND u.id=? AND u.email=? AND c.status='REJECTED' FOR UPDATE`,
    [input.commentId, input.id, input.email]
  );
  if (rows.length !== 1) throw new Error('Expected a real moderated E2E comment');
  const source = rows[0];
  const comments = [],
    notices = [];
  for (let i = 1; i < input.count; i++) {
    const id = crypto.randomUUID(),
      at = new Date(Date.now() - i * 3600000),
      text = 'Histórico E2E ' + i;
    comments.push([
      id,
      source.mediaId,
      input.id,
      crypto.randomUUID(),
      text,
      'REJECTED',
      source.moderationReason,
      source.moderatedById,
      at,
      2,
      at,
      at,
    ]);
    notices.push([crypto.randomUUID(), input.id, id, 2, text, source.moderationReason, at, at]);
  }
  await connection.query(
    'INSERT INTO feed_photo_comments (id,mediaId,authorId,requestId,text,status,moderationReason,moderatedById,reviewedAt,version,createdAt,updatedAt) VALUES ?',
    [comments]
  );
  await connection.query(
    'INSERT INTO feed_photo_comment_notifications (id,recipientId,commentId,commentVersion,commentText,reason,createdAt,updatedAt) VALUES ?',
    [notices]
  );
  await connection.commit();
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  await connection.end();
}
