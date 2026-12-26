import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../lib/api';
import { readBootstrapCache, saveBootstrapCache } from './syncEngine';

export interface BootstrapPayload {
  divisions: { id: string; name: string; code: string; isActive: boolean }[];
  subteams: { id: string; name: string; isActive: boolean }[];
  tags: { id: string; name: string; category: string; isActive: boolean }[];
  motors: { id: string; name: string; isActive: boolean }[];
  propellers: { id: string; name: string; isActive: boolean }[];
  airframes: {
    id: string;
    regCode: string;
    name: string;
    divisionId: string;
    defaultMotorId: string | null;
    defaultPropellerId: string | null;
    status: string;
  }[];
  // section and isRequired are missing from a cache written before checklists had groups
  checklists: { id: string; divisionId: string | null; label: string; section?: string; sortOrder: number; isRequired?: boolean; isActive: boolean }[];
  batteries: { id: string; packCode: string; cellConfig: string; chargeState: string; healthStatus: string }[];
  noteTemplates: { id: string; name: string; description: string; contentJson: unknown[]; isActive: boolean }[];
  referenceCategories: { id: string; name: string; description: string; isActive: boolean }[];
}

export function useBootstrap() {
  return useQuery<BootstrapPayload>({
    queryKey: ['bootstrap'],
    queryFn: async () => {
      try {
        const fresh = await apiRequest<BootstrapPayload>('/sync/bootstrap');
        await saveBootstrapCache(fresh).catch(() => undefined);
        return fresh;
      } catch (err) {
        const cached = await readBootstrapCache<BootstrapPayload>().catch(() => null);
        if (cached) return cached;
        throw err;
      }
    },
    staleTime: 60_000,
  });
}
