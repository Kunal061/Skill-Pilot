'use client';

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { apiClient } from '@/lib/api-client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ApplicationTabs } from '@/components/dashboard/application-tabs';
import { AnalysisProgressTracker } from '@/components/dashboard/analysis-progress-tracker';
import { isApplicationRunning, shouldPollForResult } from '@/lib/application-status';
import { useApplicationRealtime } from '@/hooks/use-application-realtime';
import { Input } from '@/components/ui/input';

const RESULT_POLL_INTERVAL_MS = 4_000;

export default function AnalysisPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const { application, progressData } = useApplicationRealtime(id);
  const [skillQuery, setSkillQuery] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['analysis', id],
    queryFn: () => apiClient.getAnalysis(id),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const status = application?.status;
      const shouldRefreshWhilePending = !query.state.data && shouldPollForResult(status, application?.updatedAt);
      return shouldRefreshWhilePending ? RESULT_POLL_INTERVAL_MS : false;
    },
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading analysis...</p>;
  if (isError || !data) {
    const isProcessing = isApplicationRunning(application?.status);

    if (isProcessing && progressData) {
      return (
        <div className="space-y-6">
          <ApplicationTabs id={id} />
          <AnalysisProgressTracker data={progressData} />
          <p className="text-sm text-muted-foreground">Analysis is still running. This page will auto-refresh.</p>
        </div>
      );
    }

    return <p className="text-sm text-destructive">Analysis not available yet.</p>;
  }

  const query = skillQuery.trim().toLowerCase();
  const filteredSkills = query
    ? data.extractedSkills.filter((skill) => {
        const haystack = [skill.name, skill.category, skill.level]
          .filter((value): value is string => Boolean(value))
          .join(' ')
          .toLowerCase();
        return haystack.includes(query);
      })
    : data.extractedSkills;

  return (
    <div className="space-y-6">
      <ApplicationTabs id={id} />

      <Card>
        <CardHeader>
          <CardTitle className="font-serif text-2xl">CV Analysis</CardTitle>
          <CardDescription>{data.summary}</CardDescription>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <ScoreCard label="CV Score" value={data.cvScore} />
        <ScoreCard label="ATS Score" value={data.atsScore} />
        <ScoreCard label="Role Match" value={data.roleMatchScore} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Extracted Skills</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Input
                placeholder="Search skills…"
                value={skillQuery}
                onChange={(event) => setSkillQuery(event.target.value)}
                aria-label="Search extracted skills"
              />
              <p className="text-xs text-muted-foreground">
                Showing {filteredSkills.length} of {data.extractedSkills.length}
              </p>

              {filteredSkills.length === 0 ? (
                <p className="text-sm text-muted-foreground">No skills found.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {filteredSkills.map((skill) => (
                    <li key={skill.id} className="rounded-md bg-muted p-2">
                      <span className="font-medium">{skill.name}</span>
                      {skill.level ? <span className="text-muted-foreground"> · {skill.level}</span> : null}
                      {skill.category ? <span className="text-muted-foreground"> · {skill.category}</span> : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Skill Gaps</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {data.skillGaps.map((gap) => (
                <li key={gap.id} className="rounded-md bg-muted p-2">
                  <span className="font-medium">{gap.name}</span>
                  {gap.gapScore ? <span className="text-muted-foreground"> · Gap {gap.gapScore}</span> : null}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Strong Areas</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1 pl-4 text-sm">
              {data.strongAreas?.map((item) => <li key={item}>{item}</li>) || <li>Not available</li>}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Weak Areas</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1 pl-4 text-sm">
              {data.weakAreas?.map((item) => <li key={item}>{item}</li>) || <li>Not available</li>}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Resume Feedback</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1 pl-4 text-sm">
            {data.resumeFeedback?.map((item) => <li key={item}>{item}</li>) || <li>Not available</li>}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function ScoreCard({ label, value }: { label: string; value?: number | null }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold">{value ?? '-'}</p>
      </CardContent>
    </Card>
  );
}
