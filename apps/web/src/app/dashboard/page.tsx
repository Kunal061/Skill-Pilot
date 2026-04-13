'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ChartNoAxesCombined, Clock4, Filter, Search, Sparkles, Workflow } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '@/components/dashboard/status-badge';
import type { Application, ApplicationStatus } from '@/types';

const PAGE_SIZE = 10;

const statusMeta: Record<ApplicationStatus, { title: string; detail: string }> = {
  DRAFT: {
    title: 'Draft',
    detail: 'Application metadata exists, but upload has not started yet.',
  },
  UPLOAD_PENDING: {
    title: 'Upload Pending',
    detail: 'The signed URL is ready and waiting for a CV file upload.',
  },
  UPLOADED: {
    title: 'Uploaded',
    detail: 'CV is in storage and queued for extraction and analysis.',
  },
  PROCESSING: {
    title: 'Processing',
    detail: 'AI pipeline is running extraction, scoring, and roadmap generation.',
  },
  ANALYZED: {
    title: 'Analyzed',
    detail: 'All core outputs are generated and ready for review.',
  },
  FAILED: {
    title: 'Failed',
    detail: 'Processing stopped due to an error. Open the application for details.',
  },
};

type DashboardFilter = 'ALL' | ApplicationStatus;

const filterOptions: Array<{ value: DashboardFilter; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'ANALYZED', label: 'Analyzed' },
  { value: 'FAILED', label: 'Failed' },
  { value: 'UPLOAD_PENDING', label: 'Pending Upload' },
];

export default function DashboardPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const activeFilter = useMemo<DashboardFilter>(() => {
    const raw = searchParams.get('status');
    if (!raw) {
      return 'ALL';
    }

    const match = filterOptions.find((option) => option.value === raw);
    return match ? match.value : 'ALL';
  }, [searchParams]);

  const currentPage = useMemo(() => {
    const rawPage = Number(searchParams.get('page') || '1');
    if (!Number.isFinite(rawPage) || rawPage < 1) {
      return 1;
    }

    return Math.floor(rawPage);
  }, [searchParams]);

  const activeSkill = useMemo(() => {
    const raw = searchParams.get('skill');
    return raw ? raw.trim() : '';
  }, [searchParams]);

  const [skillDraft, setSkillDraft] = useState(activeSkill);
  const [debouncedSkillDraft, setDebouncedSkillDraft] = useState(activeSkill);

  useEffect(() => {
    setSkillDraft(activeSkill);
    setDebouncedSkillDraft(activeSkill);
  }, [activeSkill]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedSkillDraft(skillDraft);
    }, 350);

    return () => {
      window.clearTimeout(handle);
    };
  }, [skillDraft]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['applications-paginated', activeFilter, currentPage, activeSkill],
    queryFn: () =>
      apiClient.listApplicationsPaginated({
        page: currentPage,
        pageSize: PAGE_SIZE,
        status: activeFilter === 'ALL' ? undefined : activeFilter,
        skill: activeSkill ? activeSkill : undefined,
      }),
  });

  const applications = data?.items ?? [];
  const totalApplications = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const pageRangeStart = totalApplications ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const pageRangeEnd = totalApplications ? Math.min(totalApplications, (currentPage - 1) * PAGE_SIZE + applications.length) : 0;

  const processing = applications.filter((item) => item.status === 'PROCESSING').length;
  const analyzed = applications.filter((item) => item.status === 'ANALYZED').length;
  const completionRate = applications.length ? Math.round((analyzed / applications.length) * 100) : 0;
  const stats = { processing, analyzed, completionRate };

  const visiblePages = useMemo(() => getVisiblePages(currentPage, totalPages), [currentPage, totalPages]);

  const updateQueryState = useCallback(
    (nextPage: number, nextFilter: DashboardFilter = activeFilter, nextSkill: string = activeSkill) => {
      const params = new URLSearchParams(searchParams.toString());

      if (nextFilter === 'ALL') {
        params.delete('status');
      } else {
        params.set('status', nextFilter);
      }

      const normalizedSkill = nextSkill.trim();
      if (!normalizedSkill) {
        params.delete('skill');
      } else {
        params.set('skill', normalizedSkill);
      }

      if (nextPage <= 1) {
        params.delete('page');
      } else {
        params.set('page', String(nextPage));
      }

      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [activeFilter, activeSkill, pathname, router, searchParams],
  );

  useEffect(() => {
    const normalized = debouncedSkillDraft.trim();
    if (normalized === activeSkill) {
      return;
    }

    updateQueryState(1, activeFilter, normalized);
  }, [activeFilter, activeSkill, debouncedSkillDraft, updateQueryState]);

  const onFilterChange = (nextFilter: DashboardFilter) => {
    updateQueryState(1, nextFilter, activeSkill);
  };

  const onPageChange = (nextPage: number) => {
    const boundedPage = Math.min(Math.max(1, nextPage), totalPages);
    updateQueryState(boundedPage, activeFilter, activeSkill);
  };

  const skillSuggestionsQuery = useQuery({
    queryKey: ['application-skill-suggestions', debouncedSkillDraft],
    queryFn: () => apiClient.listApplicationSkills({ q: debouncedSkillDraft.trim(), limit: 12 }),
    enabled: debouncedSkillDraft.trim().length >= 2,
    staleTime: 30_000,
  });

  const skillSuggestions = skillSuggestionsQuery.data ?? [];
  const activeFilterLabel = activeFilter === 'ALL' ? 'All' : statusMeta[activeFilter].title;
  const activeFilterSummary = activeSkill ? `${activeFilterLabel} + Skill: ${activeSkill}` : activeFilterLabel;

  return (
    <div className="space-y-6">
      <section className="relative isolate overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-sky-100 via-cyan-50 to-amber-50 shadow-xl shadow-sky-100/70">
        <div className="relative z-10 grid gap-6 p-6 md:grid-cols-[1.7fr_1fr] md:p-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-white/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              Performance Mode
            </div>
            <CardTitle className="font-serif text-3xl leading-tight sm:text-4xl">
              Build your next role strategy with efficient pipeline tracking.
            </CardTitle>
            <CardDescription className="max-w-2xl text-base text-muted-foreground">
              Filter by status, navigate page-by-page, and open any application with reduced UI and network overhead.
            </CardDescription>
            <div className="flex flex-wrap gap-3">
              <Button asChild className="gap-2">
                <Link href="/dashboard/upload">
                  New Upload
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="bg-white/70">
                <Link href="/dashboard/upload">Tune Existing Flow</Link>
              </Button>
            </div>
          </div>

          <Card className="border-cyan-200/70 bg-white/75 shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Pipeline Snapshot</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-0 text-sm">
              <div className="flex items-center justify-between rounded-lg bg-white p-3">
                <span className="text-muted-foreground">Total Applications</span>
                <span className="font-semibold">{totalApplications}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-white p-3">
                <span className="text-muted-foreground">Current Page</span>
                <span className="font-semibold">
                  {currentPage}/{totalPages}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-white p-3">
                <span className="text-muted-foreground">Page Completion</span>
                <span className="font-semibold">{stats.completionRate}%</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <MetricCard icon={Workflow} label="Total Pipelines" value={totalApplications} tone="sky" />
        <MetricCard icon={Clock4} label="Running (This Page)" value={stats.processing} tone="amber" />
        <MetricCard icon={ChartNoAxesCombined} label="Analyzed (This Page)" value={stats.analyzed} tone="emerald" />
        <MetricCard icon={Filter} label="Active Filter" value={activeFilterSummary} tone="cyan" />
      </section>

      <Card className="border-border/70 bg-white/80">
        <CardContent className="space-y-3 pt-6">
          <div className="flex flex-wrap items-center gap-2">
            {filterOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => onFilterChange(option.value)}
                className={
                  activeFilter === option.value
                    ? 'rounded-full border border-primary/20 bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-md'
                    : 'rounded-full border border-border/70 bg-white px-4 py-2 text-xs font-semibold text-muted-foreground transition hover:border-primary/30 hover:text-foreground'
                }
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="bg-white pl-9"
                placeholder="Search CVs by extracted skill…"
                value={skillDraft}
                onChange={(event) => setSkillDraft(event.target.value)}
                list="skill-suggestions"
                aria-label="Search applications by extracted skill"
              />
              <datalist id="skill-suggestions">
                {skillSuggestions.map((skill) => (
                  <option key={skill} value={skill} />
                ))}
              </datalist>
            </div>

            <Button
              variant="outline"
              className="bg-white"
              onClick={() => {
                setSkillDraft('');
                updateQueryState(1, activeFilter, '');
              }}
              disabled={!skillDraft.trim()}
            >
              Clear
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          Showing {pageRangeStart}-{pageRangeEnd} of {totalApplications}
        </span>
        <span>Page size: {PAGE_SIZE}</span>
      </div>

      {isLoading ? <p className="text-sm text-muted-foreground">Loading applications...</p> : null}
      {isError ? <p className="text-sm text-destructive">Failed to load applications.</p> : null}

      <Tabs defaultValue="board" className="space-y-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-semibold">Your Applications</h2>
            <p className="text-sm text-muted-foreground">Switch views and inspect status details quickly.</p>
          </div>
          <TabsList>
            <TabsTrigger value="board">Board View</TabsTrigger>
            <TabsTrigger value="timeline">Timeline View</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="board">
          <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
            <div className="grid gap-4">
              {applications.length ? (
                applications.map((application) => <ApplicationCard key={application.id} application={application} />)
              ) : (
                <Card>
                  <CardContent className="pt-6">
                    <p className="text-sm text-muted-foreground">
                      {totalApplications
                        ? 'No applications match this filter on this page.'
                        : 'No applications yet. Upload your first CV to get started.'}
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>

            <div className="space-y-3">
              <Accordion type="single" collapsible>
                <AccordionItem value="triage">
                  <AccordionTrigger>Pipeline Playbook</AccordionTrigger>
                  <AccordionContent>
                    Prioritize items in <strong>Processing</strong>, then review newly <strong>Analyzed</strong> profiles for roadmap quality.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="quality">
                  <AccordionTrigger>Quality Checklist</AccordionTrigger>
                  <AccordionContent>
                    Check CV Score, ATS Score, and Role Match before accepting recommendations for interview prep.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="recovery">
                  <AccordionTrigger>Failure Recovery</AccordionTrigger>
                  <AccordionContent>
                    For failed jobs, re-upload a PDF CV and verify file readability. Most issues are caused by malformed files.
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="timeline">
          {applications.length ? (
            <Card className="border-border/80 bg-white/80">
              <CardContent className="pt-6">
                <ol className="space-y-5">
                  {applications.map((application) => (
                    <li key={application.id} className="relative pl-7">
                      <span className="absolute left-0 top-1.5 h-3 w-3 rounded-full bg-primary" />
                      <div className="absolute left-[5px] top-5 h-[calc(100%-8px)] w-px bg-border" />
                      <div className="rounded-xl border border-border/70 bg-white p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold">{application.originalFileName || 'Untitled CV'}</p>
                            <p className="text-sm text-muted-foreground">{new Date(application.createdAt).toLocaleString()}</p>
                          </div>
                          <div className="flex items-center gap-3">
                            <StatusBadge status={application.status} />
                            {application.s3Url ? (
                              <Button asChild variant="outline">
                                <Link href={`/dashboard/applications/${application.id}/cv`}>View CV</Link>
                              </Button>
                            ) : null}
                            <Button asChild variant="outline">
                              <Link href={`/dashboard/applications/${application.id}`}>Open</Link>
                            </Button>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">No timeline entries for the current filter.</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <Card className="border-border/70 bg-white/80">
        <CardContent className="flex flex-wrap items-center justify-center gap-2 py-5">
          <Button variant="outline" onClick={() => onPageChange(1)} disabled={!data?.hasPrevPage || isLoading}>
            First
          </Button>
          <Button variant="outline" onClick={() => onPageChange(currentPage - 1)} disabled={!data?.hasPrevPage || isLoading}>
            Prev
          </Button>

          {visiblePages.map((page) => (
            <Button
              key={page}
              variant={page === currentPage ? 'default' : 'outline'}
              onClick={() => onPageChange(page)}
              disabled={isLoading}
            >
              {page}
            </Button>
          ))}

          <Button variant="outline" onClick={() => onPageChange(currentPage + 1)} disabled={!data?.hasNextPage || isLoading}>
            Next
          </Button>
          <Button variant="outline" onClick={() => onPageChange(totalPages)} disabled={!data?.hasNextPage || isLoading}>
            Last
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function ApplicationCard({ application }: { application: Application }) {
  return (
    <Card className="border-border/80 bg-white/85">
      <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-6">
        <div className="space-y-1">
          <p className="font-semibold">{application.originalFileName || 'Untitled CV'}</p>
          <p className="text-sm text-muted-foreground">Created {new Date(application.createdAt).toLocaleString()}</p>
          <p className="text-xs text-muted-foreground">{statusMeta[application.status].detail}</p>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={application.status} />
          {application.s3Url ? (
            <Button asChild variant="outline" className="bg-white">
              <Link href={`/dashboard/applications/${application.id}/cv`}>View CV</Link>
            </Button>
          ) : null}
          <Button asChild variant="outline" className="bg-white">
            <Link href={`/dashboard/applications/${application.id}`}>Open</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function getVisiblePages(currentPage: number, totalPages: number) {
  const windowSize = 5;
  if (totalPages <= windowSize) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const half = Math.floor(windowSize / 2);
  let start = Math.max(1, currentPage - half);
  const end = Math.min(totalPages, start + windowSize - 1);

  if (end - start + 1 < windowSize) {
    start = Math.max(1, end - windowSize + 1);
  }

  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function MetricCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  tone: 'sky' | 'amber' | 'emerald' | 'cyan';
}) {
  const tones = {
    sky: 'from-sky-100 to-sky-50 text-sky-700',
    amber: 'from-amber-100 to-amber-50 text-amber-700',
    emerald: 'from-emerald-100 to-emerald-50 text-emerald-700',
    cyan: 'from-cyan-100 to-cyan-50 text-cyan-700',
  } as const;

  return (
    <Card className="border-border/80 bg-white/85">
      <CardContent className="pt-6">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
            <p className="text-2xl font-semibold">{value}</p>
          </div>
          <div className={`rounded-lg bg-gradient-to-br p-2 ${tones[tone]}`}>
            <Icon className="h-4 w-4" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
