'use client';

import { AppShell } from '@/components/dashboard/app-shell';
import { useRequireAuth } from '@/hooks/use-require-auth';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { isLoading } = useRequireAuth();

  if (isLoading) {
    return <div className="p-8 text-sm text-muted-foreground">Loading dashboard...</div>;
  }

  return <AppShell>{children}</AppShell>;
}
