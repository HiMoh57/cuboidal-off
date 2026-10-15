import { createClient } from '@supabase/supabase-js';

const metaEnv = (import.meta as any).env || {};
const supabaseUrl = metaEnv.VITE_SUPABASE_URL || 'https://vugowambqcrfqevnoyhl.supabase.co';
const supabaseAnonKey = metaEnv.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ1Z293YW1icWNyZnFldm5veWhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE5MDEyNjEsImV4cCI6MjEwNzQ3NzI2MX0.S9eaLRzOTHNqkUVIChUyV5lcSMMdOu86i-4NO-0xjHY';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
