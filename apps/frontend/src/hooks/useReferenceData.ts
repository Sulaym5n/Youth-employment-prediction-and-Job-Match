import { useQuery } from '@tanstack/react-query';
import { get } from '@/services/api';
import type { Category } from '@/types/api';

export function useCategories() {
  return useQuery({ queryKey: ['categories'], queryFn: () => get<Category[]>('/job-categories'), staleTime: 10 * 60_000 });
}
