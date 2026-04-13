'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpenCheck, Compass, FileText, FolderKanban, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ApplicationTabs({ id }: { id: string }) {
  const pathname = usePathname();

  const items = [
    { label: 'Status', href: `/dashboard/applications/${id}`, icon: FolderKanban },
    { label: 'CV', href: `/dashboard/applications/${id}/cv`, icon: FileText },
    { label: 'Analysis', href: `/dashboard/applications/${id}/analysis`, icon: BookOpenCheck },
    { label: 'Roadmap', href: `/dashboard/applications/${id}/roadmap`, icon: Compass },
    { label: 'Recommendations', href: `/dashboard/applications/${id}/recommendations`, icon: Sparkles },
  ];

  return (
    <div className="rounded-2xl border border-border/70 bg-white/70 p-2 shadow-lg shadow-sky-100/40 backdrop-blur">
      <div className="flex flex-wrap gap-2">
        {items.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition',
                pathname === item.href
                  ? 'bg-primary text-primary-foreground shadow-md shadow-sky-500/20'
                  : 'bg-white text-muted-foreground hover:-translate-y-0.5 hover:text-foreground',
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
