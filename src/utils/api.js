import { supabase } from '../supabaseClient';

export const API_URL =
  import.meta.env.VITE_API_URL ||
  'https://trucks-vistoria-app-1.onrender.com/api';

export async function obterCabecalhoAutorizacao(usuarioId) {
  if (!supabase) throw new Error('Autenticação não configurada.');
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const session = data.session;
  if (!session?.access_token || (usuarioId && session.user?.id !== usuarioId)) {
    throw new Error('Sessão inválida ou alterada. Entre novamente para sincronizar.');
  }
  return { Authorization: `Bearer ${session.access_token}` };
}

export async function fetchApiAutenticada(path, options = {}, usuarioId) {
  const autorizacao = await obterCabecalhoAutorizacao(usuarioId);
  const headers = new Headers(options.headers);
  headers.set('Authorization', autorizacao.Authorization);
  return fetch(`${API_URL}${path}`, { ...options, headers });
}
