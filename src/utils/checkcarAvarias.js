export const TIPOS_AVARIA = [
  { valor: 'A', label: 'Amassado' },
  { valor: 'R', label: 'Riscado' },
  { valor: 'X', label: 'Quebrado' },
  { valor: 'F', label: 'Faltante' },
  { valor: 'T', label: 'Trincado' },
  { valor: 'M', label: 'Manchado' }
];

const POSICOES_ANTIGAS = {
  frente: { x: 12, y: 50 },
  capo: { x: 30, y: 50 },
  para_brisa: { x: 41, y: 50 },
  teto: { x: 51, y: 50 },
  vidro_traseiro: { x: 61, y: 50 },
  traseira: { x: 69, y: 50 },
  traseira_bumper: { x: 79, y: 50 },
  lateral_esquerda_cima: { x: 49, y: 16 },
  lateral_direita_baixo: { x: 49, y: 84 }
};

export function nomeTipoAvaria(tipo) {
  return TIPOS_AVARIA.find(item => item.valor === tipo)?.label || tipo;
}

export function normalizarAvarias(valor) {
  let dados = valor;

  if (typeof dados === 'string') {
    try {
      dados = JSON.parse(dados);
    } catch {
      return [];
    }
  }

  if (Array.isArray(dados)) {
    return dados
      .filter(item => item && typeof item === 'object' && (item.tipo || item.sigla))
      .map((item, indice) => ({
        id: String(item.id || `avaria-${indice}`),
        tipo: String(item.tipo || item.sigla).toUpperCase(),
        x: Number.isFinite(Number(item.x)) ? Math.min(100, Math.max(0, Number(item.x))) : 50,
        y: Number.isFinite(Number(item.y)) ? Math.min(100, Math.max(0, Number(item.y))) : 50
      }));
  }

  if (dados && typeof dados === 'object') {
    return Object.entries(dados)
      .filter(([, dano]) => dano)
      .map(([peca, dano], indice) => {
        const dadosDano = typeof dano === 'object' ? dano : { tipo: dano };
        const posicao = POSICOES_ANTIGAS[peca] || { x: 50, y: 50 };
        return {
          id: String(dadosDano.id || `legado-${peca}-${indice}`),
          tipo: String(dadosDano.tipo || dadosDano.sigla).toUpperCase(),
          x: Number.isFinite(Number(dadosDano.x)) ? Number(dadosDano.x) : posicao.x,
          y: Number.isFinite(Number(dadosDano.y)) ? Number(dadosDano.y) : posicao.y
        };
      });
  }

  return [];
}

