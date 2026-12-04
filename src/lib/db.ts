import { supabase } from './supabase';

export function db() {
  if (!supabase) {
    throw new Error('Supabase не настроен. Проверьте .env.local.');
  }
  return supabase;
}
