'use client';

import { useEffect, useMemo, useState } from 'react';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { ApplicationProgressResponse, ProcessingStage } from '@/types';

const stageLabels: Record<ProcessingStage, string> = {
  RECEIVED: 'Workflow Received',
  DOWNLOADING_CV: 'Downloading CV',
  EXTRACTING_TEXT: 'Extracting PDF Text',
  RUNNING_AI: 'Running AI Analysis',
  PREPARING_CALLBACK: 'Preparing Results',
  SENDING_CALLBACK: 'Sending Results',
  COMPLETED: 'Completed',
  FAILED: 'Failed',
};

const stageOrder: ProcessingStage[] = [
  'RECEIVED',
  'DOWNLOADING_CV',
  'EXTRACTING_TEXT',
  'RUNNING_AI',
  'PREPARING_CALLBACK',
  'SENDING_CALLBACK',
  'COMPLETED',
];

export function AnalysisProgressTracker({ data }: { data: ApplicationProgressResponse }) {
  const current = data.progress;
  const currentStageIndex = stageOrder.indexOf(current.stage === 'FAILED' ? 'SENDING_CALLBACK' : current.stage);
  const failed =
    current.status === 'failure' ||
    current.stage === 'FAILED' ||
    (data.applicationStatus === 'FAILED' && current.status !== 'processing');
  const done = data.applicationStatus === 'ANALYZED' || current.status === 'success' || current.stage === 'COMPLETED';
  const [animatedPercent, setAnimatedPercent] = useState(current.percent);

  useEffect(() => {
    if (done || failed) {
      setAnimatedPercent(current.percent);
      return;
    }

    setAnimatedPercent((prev) => Math.max(prev, current.percent));

    const intervalId = window.setInterval(() => {
      setAnimatedPercent((prev) => {
        const floor = Math.max(prev, current.percent);
        if (floor >= 92) {
          return floor;
        }
        return Math.min(92, floor + Math.max(0.6, (92 - floor) * 0.06));
      });
    }, 700);

    return () => window.clearInterval(intervalId);
  }, [current.percent, done, failed]);

  const visiblePercent = done || failed ? current.percent : Math.max(current.percent, animatedPercent);
  const visibleStageIndex = useMemo(() => {
    if (done) {
      return stageOrder.length - 1;
    }
    if (failed) {
      return Math.max(currentStageIndex, 0);
    }
    const syntheticIndex = Math.min(stageOrder.length - 2, Math.floor(visiblePercent / 15));
    return Math.max(currentStageIndex, syntheticIndex);
  }, [currentStageIndex, done, failed, visiblePercent]);

  return (
    <div className="space-y-4 rounded-lg border bg-muted/20 p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium">Live Analysis Progress</p>
          <p className="text-xs text-muted-foreground">
            {current.message || stageLabels[current.stage] || 'Processing...'}
          </p>
        </div>
        <p className="text-sm font-semibold">{Math.round(visiblePercent)}%</p>
      </div>

      <Progress value={visiblePercent} className={cn(!done && !failed && 'animate-pulse')} />

      <div className="grid gap-2 md:grid-cols-2">
        {stageOrder.map((stage, index) => {
          const isCompleted = done || index < visibleStageIndex;
          const isActive = !done && !failed && index === visibleStageIndex;
          const isFailed = failed && index === visibleStageIndex;

          return (
            <div
              key={stage}
              className={cn(
                'flex items-center gap-3 rounded-md border px-3 py-2 text-sm',
                isCompleted && 'border-green-500/40 bg-green-50 text-green-700',
                isActive && 'border-blue-500/50 bg-blue-50 text-blue-700',
                isFailed && 'border-red-500/50 bg-red-50 text-red-700',
                !isCompleted && !isActive && !isFailed && 'border-border/80 text-muted-foreground',
              )}
            >
              <span
                className={cn(
                  'inline-block h-2.5 w-2.5 rounded-full bg-muted',
                  isCompleted && 'bg-green-600',
                  isActive && 'animate-pulse bg-blue-600',
                  isFailed && 'bg-red-600',
                )}
              />
              <span>{stageLabels[stage]}</span>
            </div>
          );
        })}
      </div>

      {failed && current.error ? <p className="text-sm text-destructive">Error: {current.error}</p> : null}
    </div>
  );
}
