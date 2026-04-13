'use client';

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ApplicationTabs } from '@/components/dashboard/application-tabs';
import { AnalysisProgressTracker } from '@/components/dashboard/analysis-progress-tracker';
import { isApplicationRunning, shouldPollForResult } from '@/lib/application-status';
import { useApplicationRealtime } from '@/hooks/use-application-realtime';

const RESULT_POLL_INTERVAL_MS = 4_000;

export default function RoadmapPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const { application, progressData } = useApplicationRealtime(id);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['roadmap', id],
    queryFn: () => apiClient.getRoadmap(id),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const status = application?.status;
      const shouldRefreshWhilePending = !query.state.data && shouldPollForResult(status, application?.updatedAt);
      return shouldRefreshWhilePending ? RESULT_POLL_INTERVAL_MS : false;
    },
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading roadmap...</p>;
  if (isError || !data) {
    const isProcessing = isApplicationRunning(application?.status);

    if (isProcessing && progressData) {
      return (
        <div className="space-y-6">
          <ApplicationTabs id={id} />
          <AnalysisProgressTracker data={progressData} />
          <p className="text-sm text-muted-foreground">Roadmap is being generated. This page will auto-refresh.</p>
        </div>
      );
    }

    return <p className="text-sm text-destructive">Roadmap not available yet.</p>;
  }

  return (
    <div className="space-y-6">
      <ApplicationTabs id={id} />

      <Card>
        <CardHeader>
          <CardTitle className="font-serif text-2xl">{data.title}</CardTitle>
          <CardDescription>{data.summary}</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Metric label="Readiness Score" value={data.readinessScore ? `${data.readinessScore}/100` : '-'} />
          <Metric label="Estimated Weeks" value={data.estimatedWeeks ? `${data.estimatedWeeks}` : '-'} />
        </CardContent>
      </Card>

      <div className="space-y-4">
        {[...data.topics]
          .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
          .map((topic) => (
            <Card key={topic.id}>
              <CardContent className="grid grid-cols-1 gap-4 pt-6 md:grid-cols-6">
                <div className="md:col-span-4">
                  <p className="font-semibold">{topic.title}</p>
                  <p className="text-sm text-muted-foreground">{topic.reason}</p>
                </div>
                <div className="space-y-1 text-sm text-muted-foreground md:col-span-2">
                  <p>Category: {topic.category || 'General'}</p>
                  <p>Priority: {topic.priority || 'N/A'}</p>
                  <p>Hours: {topic.estimatedHours ?? '-'}</p>
                </div>
              </CardContent>
            </Card>
          ))}
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold">{value}</p>
    </div>
  );
}
