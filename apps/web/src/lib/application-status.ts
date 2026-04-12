import type { ApplicationStatus } from '@/types';

export function isApplicationRunning(status?: ApplicationStatus) {
  return status === 'PROCESSING' || status === 'UPLOADED' || status === 'UPLOAD_PENDING';
}

export function shouldPollApplication(status?: ApplicationStatus, updatedAt?: string) {
  if (!status) {
    return true;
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
