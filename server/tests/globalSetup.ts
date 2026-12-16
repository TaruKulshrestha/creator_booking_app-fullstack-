import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod: MongoMemoryServer | undefined;

/**
 * Uses MONGODB_URI_TEST when set (e.g. a local MongoDB), otherwise starts an
 * in-memory MongoDB so tests run with zero setup.
 */
export async function setup() {
  if (!process.env.MONGODB_URI_TEST) {
    mongod = await MongoMemoryServer.create();
    process.env.MONGODB_URI_TEST = mongod.getUri('slotly_test');
  }
}

export async function teardown() {
  await mongod?.stop();
}
