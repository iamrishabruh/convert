import { Queue } from 'bullmq';
import IORedis from 'ioredis';

export type ConvertJobPayload = { jobId: string };

export function createRedisConnection() {
  return new IORedis(process.env.REDIS_URL!, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false
  });
}

export function createConvertQueue() {
  const connection = createRedisConnection();
  return new Queue<ConvertJobPayload>('convert-image-jobs', {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: { count: 500 },
      removeOnFail: { count: 1000 }
    }
  });
}
