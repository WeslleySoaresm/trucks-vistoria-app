export const MODULOS = {
  nova: 'Nova vistoria',
  admin: 'Painel do gestor',
  dados: 'Gestão de dados',
  meta: 'Metas da equipe',
  historico: 'Histórico',
  checkcar: 'CheckCar',
  ajuda: 'Ajuda',
  permissoes: 'Gestão de acessos'
};

export function normalizarRole(valor) {
  const role = valor?.toLowerCase().trim();
  if (['admin', 'administrador', 'master'].includes(role)) return 'admin';
  return role === 'gestor' ? 'gestor' : 'funcionario';
}

export function permissoesPadrao(role) {
  const perfil = normalizarRole(role);
  const permitidos = perfil === 'admin'
    ? Object.keys(MODULOS)
    : perfil === 'gestor'
      ? ['nova', 'admin', 'dados', 'checkcar', 'ajuda']
      : ['nova', 'meta', 'historico', 'checkcar', 'ajuda'];

  return Object.fromEntries(
    Object.keys(MODULOS).map(modulo => [modulo, permitidos.includes(modulo)])
  );
}
