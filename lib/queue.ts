import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { getPlanDefinition, PlanKey } from '@/lib/plans';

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
      timeout: 10 * 60 * 1000,
      removeOnComplete: { count: 500 },
      removeOnFail: { count: 1000 }
    }
  });
}

export function queuePriorityForPlan(plan?: PlanKey | string | null) {
  return getPlanDefinition(plan).queuePriority;
}
