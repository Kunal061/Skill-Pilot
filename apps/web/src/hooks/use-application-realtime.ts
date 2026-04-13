'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import { shouldPollApplication } from '@/lib/application-status';

const APPLICATION_POLL_INTERVAL_MS = 4_000;

export function useApplicationRealtime(id: string) {
  const applicationQuery = useQuery({
    queryKey: ['application', id],
    queryFn: () => apiClient.getApplication(id),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const currentStatus = query.state.data?.status;
      const currentUpdatedAt = query.state.data?.updatedAt;
      if (shouldPollApplication(currentStatus, currentUpdatedAt)) {
        return APPLICATION_POLL_INTERVAL_MS;
      }
      return false;
    },
  });

  const currentStatus = applicationQuery.data?.status;
  const currentUpdatedAt = applicationQuery.data?.updatedAt;
  const shouldPoll =
    Boolean(id) &&
    Boolean(currentStatus) &&
    shouldPollApplication(currentStatus, currentUpdatedAt);

  const progressQuery = useQuery({
    queryKey: ['application-progress', id, 'compact'],
    queryFn: () => apiClient.getApplicationProgress(id, { includeEvents: false }),
    enabled: shouldPoll,
    refetchInterval: shouldPoll ? APPLICATION_POLL_INTERVAL_MS : false,
  });

  return {
    application: applicationQuery.data,
    progressData: progressQuery.data,
    isLoading: applicationQuery.isLoading,
    isError: applicationQuery.isError,
  };
}
