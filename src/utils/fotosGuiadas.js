export const ANGULOS_FOTO = [
  { id: 'frente', nome: 'Frente' },
  { id: 'traseira', nome: 'Traseira' },
  { id: 'lateral-esquerda', nome: 'Lateral esquerda' },
  { id: 'lateral-direita', nome: 'Lateral direita' },
  { id: 'interior', nome: 'Interior' },
  { id: 'painel', nome: 'Painel e quilometragem' }
];

export const FOTO_AVARIA = { id: 'avaria', nome: 'Avarias' };
export const FOTO_EXTRA = { id: 'extra', nome: 'Outra fotografia' };

export function progressoFotos(fotos, temAvarias) {
  const obrigatorias = temAvarias === 'sim'
    ? [...ANGULOS_FOTO, FOTO_AVARIA]
    : ANGULOS_FOTO;
  const categorias = new Set(fotos.map(foto => foto.categoria));
  const emFalta = obrigatorias.filter(angulo => !categorias.has(angulo.id));

  return {
    total: obrigatorias.length,
    concluidas: obrigatorias.length - emFalta.length,
    emFalta,
    proxima: emFalta[0]
  };
}
