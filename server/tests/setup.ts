import { afterAll, beforeAll, beforeEach } from 'vitest';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.DEMO_MODE = 'true';

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI_TEST!);
});

beforeEach(async () => {
  const collections = await mongoose.connection.db!.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
});
