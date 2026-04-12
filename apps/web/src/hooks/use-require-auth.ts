'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getToken } from '@/lib/auth';
import { apiClient } from '@/lib/api-client';
import type { User } from '@/types';

export function useRequireAuth() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace('/login');
      return;
    }

    apiClient
      .me()
      .then((resolvedUser) => setUser(resolvedUser))
      .catch(() => {
        router.replace('/login');
      })
      .finally(() => setIsLoading(false));
  }, [router]);

  return { user, isLoading };
}
