import { createClient } from '@supabase/supabase-js';
import { parseSupabaseEnv } from './env';

const env = parseSupabaseEnv(import.meta.env);
if (!env.ok) throw new Error(env.problems.join(' '));

export const supabase = createClient(env.config.url, env.config.key);
