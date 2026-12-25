import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

function urlHttpValida(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

export const supabaseConfiguracaoAusente =
  !supabaseAnonKey || !urlHttpValida(supabaseUrl)

export const supabase = supabaseConfiguracaoAusente
  ? null
  : createClient(supabaseUrl, supabaseAnonKey)