import { config } from "dotenv";
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';

export default async function setup() {
  config({ path: '.env.test', override: true });

  const url = new URL(process.env.DIRECT_URL ?? '');
  if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
    throw new Error(`Refusing to run tests against ${url.hostname}: tests must use a local database`);
  };

  const sql = postgres(url.toString(), { max: 1, onnotice: () => {} });
  try {
    await migrate(drizzle(sql), { migrationsFolder: './drizzle'});
    await sql`delete from auth.users where email like '%@test.local'`;
  } finally {
    await sql.end();
  }
}