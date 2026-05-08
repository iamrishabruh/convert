import { Queue } from 'bullmq';
import IORedis from 'ioredis';

export type ConvertJobPayload = { jobId: string; userId: string };

let connection: IORedis | undefined;
let queue: Queue<ConvertJobPayload> | undefined;

export function getRedisConnection() {
  if (!connection) {
    connection = new IORedis(process.env.REDIS_URL!, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    });
  }
  return connection;
}

export function getConvertQueue() {
  if (!queue) {
    queue = new Queue<ConvertJobPayload>('convert-jobs', {
      connection: getRedisConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { age: 60 * 60 * 24 * 7, count: 1000 },
        removeOnFail: { age: 60 * 60 * 24 * 14, count: 1000 },
      },
    });
  }
  return queue;
}
