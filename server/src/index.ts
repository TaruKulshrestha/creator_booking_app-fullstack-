import { env } from './config/env';
import { createApp } from './app';
import { connectDb } from './db';

const RETRY_MS = 5000;
const safeUri = env.MONGODB_URI.replace(/\/\/[^@]*@/, '//***@');

async function connectWithRetry(firstAttempt = true): Promise<void> {
  try {
    await connectDb(env.MONGODB_URI);
    console.log(`[db] connected to ${safeUri}`);
  } catch (err) {
    if (firstAttempt) {
      console.error(`[db] could not connect to MongoDB at ${safeUri}: ${(err as Error).message}`);
      console.error('     Start MongoDB locally (or: docker run -p 27017:27017 mongo:7).');
      console.error(`     Retrying every ${RETRY_MS / 1000}s…`);
    }
    setTimeout(() => void connectWithRetry(false), RETRY_MS);
  }
}

const app = createApp();
app.listen(env.PORT, () => {
  console.log(
    `[api] listening on http://localhost:${env.PORT} (demo mode: ${env.DEMO_MODE ? 'on' : 'off'})`,
  );
});
void connectWithRetry();
