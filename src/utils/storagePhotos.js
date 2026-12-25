import { supabase } from '../supabaseClient';

const STORAGE_BUCKET = 'vistorias';

export async function obterUrlFotoAssinada(path) {
  if (!path) throw new Error('Caminho da foto não informado.');
  if (/^https?:\/\//i.test(path)) return path;

  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(path, 60 * 60);

  if (error) throw error;
  return data.signedUrl;
}

export async function baixarFotoArmazenada(path, nomeArquivo) {
  const url = await obterUrlFotoAssinada(path);
  const response = await fetch(url);
  if (!response.ok) throw new Error('Não foi possível baixar a foto.');

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);

  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = nomeArquivo;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
