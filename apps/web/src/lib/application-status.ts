import type { ApplicationStatus } from '@/types';

const POST_ANALYZED_RESULT_GRACE_MS = 90_000;

export function isApplicationRunning(status?: ApplicationStatus) {
  return status === 'PROCESSING' || status === 'UPLOADED' || status === 'UPLOAD_PENDING';
}

export function shouldPollForResult(status?: ApplicationStatus, updatedAt?: string) {
  if (isApplicationRunning(status)) {
    return true;
  }

  if (status !== 'ANALYZED' || !updatedAt) {
    return false;
  }

  // Keep polling briefly after analyzed for eventual consistency between status and generated artifacts.
  return Date.now() - new Date(updatedAt).getTime() < POST_ANALYZED_RESULT_GRACE_MS;
}

export function shouldPollApplication(status?: ApplicationStatus, updatedAt?: string) {
  if (!status) {
    return false;
  }

  if (status === 'ANALYZED') {
    return false;
  }

  if (status !== 'FAILED') {
    return true;
  }

  if (!updatedAt) {
    return false;
  }

  // Keep polling briefly after a failure so retry callbacks can flip UI to processing/success.
  return Date.now() - new Date(updatedAt).getTime() < 5 * 60 * 1000;
}
