import { Badge } from '@/components/ui/badge';
import type { ApplicationStatus } from '@/types';

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  if (status === 'ANALYZED') return <Badge variant="success">Analyzed</Badge>;
  if (status === 'FAILED') return <Badge variant="destructive">Failed</Badge>;
  if (status === 'PROCESSING') return <Badge variant="warning">Processing</Badge>;
  if (status === 'UPLOADED') return <Badge variant="info">Uploaded</Badge>;
  if (status === 'UPLOAD_PENDING') return <Badge variant="neutral">Upload Pending</Badge>;
  return <Badge variant="neutral">Draft</Badge>;
}
