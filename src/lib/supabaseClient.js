import { createClient } from '@supabase/supabase-js'

// Nilai diambil dari file .env.local (JANGAN ditulis langsung di sini).
const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabaseReady = Boolean(url && key)
export const supabase = supabaseReady ? createClient(url, key) : null