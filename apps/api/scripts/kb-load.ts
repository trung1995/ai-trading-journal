import 'dotenv/config';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { contentHash, parseMarkdown } from '../src/kb/chunk';
import { upsertKbDocument } from '../src/db/kb';
import { createKbIndexQueue, enqueueKbIndex } from '../src/queue/kbIndex';
import { createRedis } from '../src/queue/connection';
import { sql } from '../src/db/client';
import { processKbIndex } from '../src/jobs/kbIndex';
import { embedTexts } from '../src/ai/embeddings';

const KB_DIR = path.resolve('kb'); // run from apps/api
const INLINE = process.argv.includes('--inline'); // --inline: index right away, without the queue. Prod Redis is reachable only inside Railway.

async function main(): Promise<void> {
  const redis = INLINE ? null : createRedis();
  const queue = redis ? createKbIndexQueue(redis) : null;
  try {
    const files = (await readdir(KB_DIR)).filter((f) => f.endsWith('.md'));
    for (const file of files) {
      const content = await readFile(path.join(KB_DIR, file), 'utf8');
      const { title } = parseMarkdown(content); // fails fast on a broken file
      const doc = await upsertKbDocument({
        slug: path.basename(file, '.md'),
        title,
        content,
        contentHash: contentHash(content),
      });
      if (doc.status === 'ready') {
        console.log(`= ${doc.slug}: unchanged, skipped`);
        continue;
      }
      if (queue) {
        await enqueueKbIndex(queue, { documentId: doc.id, contentHash: doc.contentHash });
        console.log(`+ ${doc.slug}: queued (${doc.status})`);
      } else {
        const outcome = await processKbIndex({ documentId: doc.id, contentHash: doc.contentHash }, { embed: embedTexts })
        console.log(`+ ${doc.slug}: ${JSON.stringify(outcome)}`);
      }
    }
  } finally {
    await queue?.close();
    await redis?.quit();
    await sql.end();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});