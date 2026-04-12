'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';

type UploadPhase = 'idle' | 'uploading' | 'finalizing' | 'processing' | 'error';

export function CvUploadForm() {
  const router = useRouter();
  const [phase, setPhase] = useState<UploadPhase>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function handleUpload(file: File) {
    setError(null);
    setProgress(0);
    setPhase('uploading');

    try {
      const created = await apiClient.createApplication({
        originalFileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
      });

      const presign = await apiClient.presignUpload({
        applicationId: created.applicationId,
        fileName: file.name,
        mimeType: file.type,
      });

      await axios.put(presign.uploadUrl, file, {
        headers: {
          'Content-Type': file.type,
        },
        onUploadProgress: (event) => {
          if (!event.total) return;
          const percent = Math.round((event.loaded / event.total) * 100);
          setProgress(percent);
        },
      });

      setPhase('finalizing');

      await apiClient.finalizeUpload({
        applicationId: created.applicationId,
        s3Key: presign.s3Key,
        s3Url: presign.publicUrl,
        originalFileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
      });

      setPhase('processing');
      router.push(`/dashboard/applications/${created.applicationId}/analysis`);
    } catch (uploadError) {
      setPhase('error');
      const message =
        uploadError instanceof Error && uploadError.message === 'Network Error'
          ? 'S3 upload failed due to bucket CORS policy. Please enable CORS for your bucket.'
          : uploadError instanceof Error
            ? uploadError.message
            : 'Upload failed';
      setError(message);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-serif text-2xl">Upload your CV</CardTitle>
        <CardDescription>PDF only. SkillPilot sends your file directly to S3 via a presigned URL.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <label className="flex cursor-pointer items-center justify-center rounded-lg border border-dashed border-border bg-white p-8 text-center transition hover:bg-muted">
          <input
            className="hidden"
            type="file"
            accept="application/pdf"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (file.type !== 'application/pdf') {
                setError('Only PDF files are accepted.');
                return;
              }
              void handleUpload(file);
            }}
          />
          <div>
            <p className="font-medium">Choose CV PDF</p>
            <p className="text-sm text-muted-foreground">Direct upload to S3, then analysis starts automatically.</p>
          </div>
        </label>

        {phase === 'uploading' ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span>Uploading to S3</span>
              <span>{progress}%</span>
            </div>
            <Progress value={progress} />
          </div>
        ) : null}

        {phase === 'finalizing' ? <p className="text-sm text-muted-foreground">Finalizing upload...</p> : null}
        {phase === 'processing' ? <p className="text-sm text-muted-foreground">Analysis started. Opening score page...</p> : null}

        {error ? (
          <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <Button variant="outline" onClick={() => router.push('/dashboard')}>
          Back to dashboard
        </Button>
      </CardContent>
    </Card>
  );
}
