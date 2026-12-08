import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  dbCredentials: {
    user: process.env.SQL_ADMIN_USER!,
    password: process.env.SQL_ADMIN_PASSWORD!,
    host: process.env.SQL_HOST!,
    port: Number(process.env.SQL_PORT ?? 5432),
    database: process.env.SQL_DB_NAME!,
    ssl: false,
  },
});
