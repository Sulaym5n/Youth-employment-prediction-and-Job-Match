import { useQuery } from '@tanstack/react-query';
import { get } from '@/services/api';
import type { Match, Profile, Vacancy } from '@/types/api';

export const useProfile = () => useQuery({ queryKey: ['profile'], queryFn: () => get<Profile>('/job-seekers/me') });

export interface Recommendation {
  match: Match;
  vacancy: Vacancy;
}
export const useRecommendations = (limit = 20) =>
  useQuery({
    queryKey: ['recommendations', limit],
    queryFn: () => get<{ disclaimer: string; items: Recommendation[] }>('/job-seekers/me/matches', { limit }),
    retry: 1,
  });
