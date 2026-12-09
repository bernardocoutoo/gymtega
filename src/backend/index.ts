import { demoBackend } from './demo.ts';
import { supabaseBackend } from './supabase.ts';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const backend = url && key ? supabaseBackend(url, key) : demoBackend();
export type { Backend } from './types.ts';
