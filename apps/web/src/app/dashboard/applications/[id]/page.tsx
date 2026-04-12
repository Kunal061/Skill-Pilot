'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/dashboard/status-badge';
import { Button } from '@/components/ui/button';
import { ApplicationTabs } from '@/components/dashboard/application-tabs';
import { AnalysisProgressTracker } from '@/components/dashboard/analysis-progress-tracker';
import { useApplicationRealtime } from '@/hooks/use-application-realtime';

export default function ApplicationStatusPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const { application: data, progressData, isLoading, isError } = useApplicationRealtime(id);

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading application...</p>;
  }

  if (isError || !data) {
    return <p className="text-sm text-destructive">Failed to load application.</p>;
  }

  return (
    <div className="space-y-6">
      <ApplicationTabs id={id} />

      <Card>
        <CardHeader>
          <CardTitle className="font-serif text-2xl">{data.originalFileName || 'Application'}</CardTitle>
          <CardDescription>Application ID: {data.id}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">Current status</span>
            <StatusBadge status={data.status} />
          </div>

          {progressData && data.status !== 'ANALYZED' ? <AnalysisProgressTracker data={progressData} /> : null}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">CV Score</p>
                <p className="text-2xl font-semibold">{data.analysis?.cvScore ?? '-'}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">ATS Score</p>
                <p className="text-2xl font-semibold">{data.analysis?.atsScore ?? '-'}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">Role Match</p>
                <p className="text-2xl font-semibold">{data.analysis?.roleMatchScore ?? '-'}</p>
              </CardContent>
            </Card>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button asChild variant="outline">
              <Link href={`/dashboard/applications/${id}/analysis`}>View Analysis</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/dashboard/applications/${id}/roadmap`}>View Roadmap</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/dashboard/applications/${id}/recommendations`}>View Recommendations</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
