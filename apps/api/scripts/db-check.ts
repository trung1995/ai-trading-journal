import 'dotenv/config';
import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL!, { prepare: false });

try {
  console.log(await sql`select 1 as ok`);
} catch (err) {
  console.error(err);
} finally {
  await sql.end();
}