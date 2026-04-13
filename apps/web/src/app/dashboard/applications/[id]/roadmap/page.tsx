'use client';

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import Image from 'next/image';
import { apiClient } from '@/lib/api-client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ApplicationTabs } from '@/components/dashboard/application-tabs';
import { AnalysisProgressTracker } from '@/components/dashboard/analysis-progress-tracker';
import { isApplicationRunning, shouldPollForResult } from '@/lib/application-status';
import { useApplicationRealtime } from '@/hooks/use-application-realtime';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { RoadmapTopic } from '@/types';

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
            <RoadmapTopicCard key={topic.id} applicationId={id} topic={topic} />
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

type VideoOrder = 'relevance' | 'viewCount' | 'rating';

function RoadmapTopicCard({ applicationId, topic }: { applicationId: string; topic: RoadmapTopic }) {
  const [expanded, setExpanded] = useState(false);
  const [order, setOrder] = useState<VideoOrder>('relevance');

  const resourcesQuery = useQuery({
    queryKey: ['roadmap-topic-resources', applicationId, topic.id, order],
    queryFn: () => apiClient.getRoadmapTopicResources(applicationId, topic.id, { order, maxResults: 3 }),
    enabled: expanded,
    staleTime: 10 * 60 * 1000,
  });

  const resources = resourcesQuery.data;

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
          <div className="space-y-2 md:col-span-4">
            <p className="font-semibold">{topic.title}</p>
            <p className="text-sm text-muted-foreground">{topic.reason}</p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {topic.category ? <Badge variant="info">{topic.category}</Badge> : <Badge>General</Badge>}
              {topic.priority ? <Badge variant="warning">Priority: {topic.priority}</Badge> : null}
              {topic.estimatedHours !== null && topic.estimatedHours !== undefined ? (
                <Badge>Hours: {topic.estimatedHours}</Badge>
              ) : null}
            </div>
          </div>

          <div className="flex items-start justify-end md:col-span-2">
            <Button variant="outline" size="sm" onClick={() => setExpanded((current) => !current)}>
              {expanded ? 'Hide Resources' : 'Resources'}
            </Button>
          </div>
        </div>

        {expanded ? (
          <div className="space-y-4 rounded-xl border border-border/70 bg-white/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold">Resources</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={order === 'relevance' ? 'default' : 'outline'}
                  onClick={() => setOrder('relevance')}
                >
                  Relevance
                </Button>
                <Button
                  size="sm"
                  variant={order === 'viewCount' ? 'default' : 'outline'}
                  onClick={() => setOrder('viewCount')}
                >
                  Views
                </Button>
                <Button
                  size="sm"
                  variant={order === 'rating' ? 'default' : 'outline'}
                  onClick={() => setOrder('rating')}
                >
                  Rating
                </Button>
              </div>
            </div>

            {resourcesQuery.isLoading ? <p className="text-sm text-muted-foreground">Loading resources…</p> : null}
            {resourcesQuery.isError ? (
              <p className="text-sm text-destructive">Failed to load resources. Try again, or use the search links below.</p>
            ) : null}

            {resources ? (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-3">
                  <p className="text-sm font-semibold">What you can do next</p>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {resources.actions.map((action) => (
                      <li key={action}>{action}</li>
                    ))}
                  </ul>

                  <p className="text-sm font-semibold">Also learn</p>
                  <div className="flex flex-wrap gap-2">
                    {resources.alsoSkills.map((skill) => (
                      <Badge key={skill} variant="neutral">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold">YouTube videos</p>
                    {resources.youtube.source === 'search_only' ? (
                      <span className="text-xs text-muted-foreground">Search links only</span>
                    ) : null}
                  </div>

                  {resources.youtube.videos.length ? (
                    <div className="space-y-2">
                      {resources.youtube.videos.map((video) => (
                        <a
                          key={video.id}
                          href={video.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex gap-3 rounded-lg border border-border/70 bg-white p-3 transition hover:bg-muted"
                        >
                          {video.thumbnailUrl ? (
                            <Image
                              src={video.thumbnailUrl}
                              alt={video.title}
                              width={160}
                              height={90}
                              className="h-14 w-24 flex-none rounded-md object-cover"
                            />
                          ) : null}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{video.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {video.channelTitle}
                              {video.viewCount ? ` · ${video.viewCount.toLocaleString()} views` : ''}
                            </p>
                          </div>
                        </a>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No videos found. Use the search links below.</p>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {resources.youtube.searches.map((search) => (
                      <a
                        key={search.label}
                        href={search.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-full border border-border/70 bg-white px-3 py-1 text-xs font-semibold text-muted-foreground transition hover:text-foreground"
                      >
                        {search.label}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
