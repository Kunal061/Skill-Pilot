'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, LogOut, Sparkles, UploadCloud } from 'lucide-react';
import { clearToken } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

const links = [
  {
    href: '/dashboard',
    label: 'Overview',
    helper: 'Live pipeline',
    icon: LayoutDashboard,
  },
  {
    href: '/dashboard/upload',
    label: 'Upload CV',
    helper: 'Start new analysis',
    icon: UploadCloud,
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-28 top-12 h-64 w-64 rounded-full bg-sky-300/30 blur-3xl" />
        <div className="absolute right-0 top-0 h-72 w-72 rounded-full bg-amber-300/25 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-cyan-300/20 blur-3xl" />
      </div>

      <header className="sticky top-0 z-30 border-b border-border/60 bg-white/65 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">SkillPilot AI</p>
            <h1 className="font-serif text-lg font-semibold text-foreground">Learning Path Command Center</h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden rounded-full border border-border/70 bg-white/70 px-3 py-1 text-xs font-medium text-muted-foreground sm:block">
              {today}
            </div>
            <Button
              variant="outline"
              className="gap-2 bg-white/75"
              onClick={() => {
                clearToken();
                router.replace('/login');
              }}
            >
              <LogOut className="h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-10 pt-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 lg:flex-row">
          <aside className="w-full lg:max-w-xs">
            <div className="space-y-5 rounded-2xl border border-border/70 bg-white/75 p-4 shadow-xl shadow-sky-100/40 backdrop-blur">
              <div className="rounded-xl border border-cyan-100/80 bg-gradient-to-br from-cyan-50 to-sky-50 p-4">
                <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-cyan-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Status: Active
                </div>
                <p className="text-sm text-muted-foreground">
                  Your dashboard is tuned for high-impact analysis, quick triage, and faster decision-making.
                </p>
              </div>

              <nav className="space-y-2">
                {links.map((link) => {
                  const Icon = link.icon;

                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      className={cn(
                        'group block rounded-xl border border-transparent px-3 py-3 transition duration-200',
                        pathname === link.href
                          ? 'border-primary/20 bg-primary text-primary-foreground shadow-lg shadow-sky-500/20'
                          : 'bg-white/80 text-muted-foreground hover:-translate-y-0.5 hover:border-border hover:bg-white hover:text-foreground hover:shadow-md',
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <Icon className={cn('mt-0.5 h-4 w-4', pathname === link.href ? 'text-primary-foreground' : 'text-primary')} />
                        <div>
                          <p className="text-sm font-semibold">{link.label}</p>
                          <p className={cn('text-xs', pathname === link.href ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
                            {link.helper}
                          </p>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </aside>

          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>
    </div>
  );
}
