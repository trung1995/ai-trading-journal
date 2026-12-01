import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '../env';
import * as schema from './schema';

const sql = postgres(env.DATABASE_URL, { prepare: false, max: 5 });
const db = drizzle(sql, { schema });
export { sql, db };