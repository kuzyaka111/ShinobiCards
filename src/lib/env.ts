const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const hasUrl = typeof url === 'string' && /^https?:\/\/\S+$/i.test(url);
const hasKey = typeof anonKey === 'string' && anonKey.trim().length > 0;

export const env =
  hasUrl && hasKey
    ? {
        VITE_SUPABASE_URL: url as string,
        VITE_SUPABASE_ANON_KEY: anonKey as string,
      }
    : null;

export const envError = env
  ? null
  : 'Не заданы VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY. Скопируйте .env.example в .env.local и заполните значения.';
