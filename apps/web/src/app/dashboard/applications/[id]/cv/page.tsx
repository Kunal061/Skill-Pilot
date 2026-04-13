'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ApplicationTabs } from '@/components/dashboard/application-tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useApplicationRealtime } from '@/hooks/use-application-realtime';

export default function ApplicationCvPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const { application, isLoading, isError } = useApplicationRealtime(id);

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading application...</p>;
  if (isError || !application) return <p className="text-sm text-destructive">Failed to load application.</p>;

  const cvUrl = application.s3Url;

  return (
    <div className="space-y-6">
      <ApplicationTabs id={id} />

      <Card>
        <CardHeader>
          <CardTitle className="font-serif text-2xl">CV</CardTitle>
          <CardDescription>{application.originalFileName || 'Uploaded CV'}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!cvUrl ? (
            <p className="text-sm text-muted-foreground">CV not available yet.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  Preview below. If it doesn&apos;t load, use Open/Download.
                </p>
                <Button asChild variant="outline">
                  <Link href={cvUrl} target="_blank" rel="noreferrer">
                    Open/Download CV
                  </Link>
                </Button>
              </div>

              <iframe
                title="CV Preview"
                src={cvUrl}
                className="h-[80vh] w-full rounded-xl border border-border bg-white"
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

