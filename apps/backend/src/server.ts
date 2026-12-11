import { createApp } from './app';
import { env } from './config/env';
import prisma from './lib/prisma';
import logger from './lib/logger';

async function main(): Promise<void> {
  const app = createApp();

  // Fail fast when the database is unreachable.
  try {
    await prisma.$queryRaw`SELECT 1`;
    logger.info('database connection ok');
  } catch (error) {
    logger.error('database connection failed', {
      reason: error instanceof Error ? error.message : String(error),
      hint: 'Start PostgreSQL (docker compose up -d), set DATABASE_URL in .env, then run: npm run db:migrate && npm run db:seed',
    });
    process.exit(1);
  }

  const server = app.listen(env.PORT, () => {
    logger.info(`Quick Move Rwanda API listening on http://localhost:${env.PORT}/api`, {
      env: env.NODE_ENV,
      docs: `http://localhost:${env.PORT}/api/docs`,
    });
  });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info(`received ${signal}, shutting down`);
    server.close(async () => {
      await prisma.$disconnect().catch(() => undefined);
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error) => {
  logger.error('server crashed', { error: error instanceof Error ? error.stack : String(error) });
  process.exit(1);
});
