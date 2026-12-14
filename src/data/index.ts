import { localService } from './localService';
import type { DataService } from './service';

/** Swap this for a Supabase-backed DataService to go multi-user. */
export const data: DataService = localService;
export type { DataService };
export * from './types';
