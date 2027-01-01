import { useCallback, useEffect, useState } from 'react';
import { Check, Loader2, Save } from 'lucide-react';
import AsyncState from './components/AsyncState';
import { SkeletonTable } from './components/Skeleton';
import { fetchApiAutenticada } from './utils/api';

const ACOES = [
  { id: 'criar', label: 'Criar' },
  { id: 'ler', label: 'Ler' },
  { id: 'alterar', label: 'Alterar' },
  { id: 'excluir', label: 'Excluir' }
];

const MODULOS_ACOES = [
  { id: 'nova', label: 'Nova vistoria (registro)', acoes: ['criar'], protegido: true },
  { id: 'admin', label: 'Painel de vistorias', acoes: ['ler'], protegido: true },
  { id: 'dados', label: 'Gestão de vistorias', acoes: ['ler', 'excluir'], protegido: true },
  { id: 'meta', label: 'Metas e minhas vistorias', acoes: ['ler', 'excluir'], protegido: true },
  { id: 'historico', label: 'Histórico de vistorias', acoes: ['ler'], protegido: true },
  { id: 'checkcar', label: 'CheckCar', acoes: ['criar', 'ler'], protegido: false },
  { id: 'ajuda', label: 'Ajuda', acoes: ['ler'], protegido: false },
  { id: 'permissoes', label: 'Gestão de acessos', acoes: [], protegido: false },
  { id: 'usuarios', label: 'Cadastrar usuário', acoes: [], protegido: false }
];

function objetoValido(valor) {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

export default function PermissoesAcoes({
  modo,
  usuario,
  perfis,
  modulos,
  versao,
  bloqueado,
  onPendente,
  onSalvando
}) {
  const [perfil, setPerfil] = useState(perfis[0].id);
  const [busca, setBusca] = useState('');
  const [dados, setDados] = useState(null);
  const [mudancas, setMudancas] = useState({});
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const [versaoCarregada, setVersaoCarregada] = useState(versao);

  const sujeito = modo === 'perfil' ? perfil : usuario.id;
  const caminho = `/usuario/permissoes/acoes/${modo === 'perfil' ? 'roles' : 'usuarios'}/${encodeURIComponent(sujeito)}`;
  const modulosAtivos = modo === 'perfil' ? modulos[perfil] || {} : modulos;
  const pendente = Object.keys(mudancas).length > 0;

  const carregar = useCallback(async signal => {
    setCarregando(true);
    setErro('');
    try {
      const response = await fetchApiAutenticada(caminho, { signal });
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('A API acessada ainda não disponibiliza permissões por ação.');
        }
        throw new Error(await response.text() || 'Não foi possível carregar as ações.');
      }
      const resultado = await response.json();
      if (!objetoValido(resultado.permissions) || !objetoValido(resultado.overrides)
        || !Array.isArray(resultado.availableActions)) {
        throw new Error('As permissões por ação recebidas são inválidas.');
      }
      if (!signal?.aborted) setDados(resultado);
    } catch (error) {
      if (!signal?.aborted) {
        setDados(null);
        setErro(error.message || 'Falha ao carregar as ações.');
      }
    } finally {
      if (!signal?.aborted) {
        setVersaoCarregada(versao);
        setCarregando(false);
      }
    }
  }, [caminho, versao]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => carregar(controller.signal), 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [carregar, tentativa, versao]);

  const editaveis = dados
    ? MODULOS_ACOES.flatMap(modulo =>
      modulo.protegido && modulosAtivos[modulo.id]
        ? modulo.acoes
          .map(acao => `${modulo.id}.${acao}`)
          .filter(chave => dados.availableActions.includes(chave))
        : []
    )
    : [];

  const filtrados = MODULOS_ACOES.filter(modulo =>
    modulo.label.toLocaleLowerCase('pt-BR').includes(busca.trim().toLocaleLowerCase('pt-BR'))
  );

  const mudarPerfil = event => {
    if (pendente && !window.confirm('Descartar as alterações não salvas das ações?')) return;
    setPerfil(event.target.value);
    setDados(null);
    setCarregando(true);
    setErro('');
    setMudancas({});
    onPendente(false);
    setSucesso('');
  };

  const alterar = (chave, valor) => {
    const novas = { ...mudancas };
    if (valor === Boolean(dados.permissions[chave])) delete novas[chave];
    else novas[chave] = valor;
    setMudancas(novas);
    onPendente(Object.keys(novas).length > 0);
    setSucesso('');
  };

  const alterarTodas = valor => {
    setMudancas(atuais => ({
      ...atuais,
      ...Object.fromEntries(editaveis.map(chave => [chave, valor]))
    }));
    onPendente(true);
    setSucesso('');
  };

  const gravar = async (permissions, restaurando = false) => {
    setSalvando(true);
    onSalvando(true);
    setErro('');
    setSucesso('');
    try {
      const response = await fetchApiAutenticada(caminho, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ permissions })
      });
      if (!response.ok) throw new Error(await response.text() || 'Não foi possível salvar as ações.');
      setMudancas({});
      onPendente(false);
      setSucesso(restaurando ? 'Padrão restaurado e salvo.' : 'Permissões por ação salvas.');
      await carregar();
    } catch (error) {
      setErro(error.message || 'Falha ao salvar as ações.');
    } finally {
      setSalvando(false);
      onSalvando(false);
    }
  };

  return (
    <section className="permission-actions-panel" aria-labelledby={`acoes-${modo}`}>
      <div className="permission-actions-heading">
        <h3 id={`acoes-${modo}`}>Permissões por ação</h3>
        <p>Na API atualizada, as ações de vistorias são verificadas no servidor. As demais ainda não estão protegidas por ação.</p>
      </div>
      <div className="permission-actions-filters">
        {modo === 'perfil' && (
          <label>
            <span>Perfil</span>
            <select value={perfil} onChange={mudarPerfil} disabled={salvando}>
              {perfis.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          </label>
        )}
        <label>
          <span>Buscar módulo</span>
          <input type="search" value={busca} onChange={event => setBusca(event.target.value)} placeholder="Buscar" />
        </label>
      </div>
      {bloqueado && (
        <p className="permission-actions-hint">
          {modo === 'perfil'
            ? 'Salve as alterações de módulos ou use Atualizar para descartá-las antes de editar ações.'
            : 'Salve as alterações de módulos antes de editar ações.'}
        </p>
      )}
      {sucesso && <div className="permissions-message permissions-message--success" role="status"><Check size={18} /> {sucesso}</div>}
      {carregando || versaoCarregada !== versao ? (
        <div aria-busy="true"><SkeletonTable rows={4} columns={5} label="Carregando permissões por ação" /></div>
      ) : !dados ? (
        <AsyncState type="error" title="Não foi possível carregar as ações" message={erro} onRetry={() => { setCarregando(true); setTentativa(atual => atual + 1); }} />
      ) : (
        <>
          {erro && <div className="permissions-message permissions-message--error" role="alert">{erro}</div>}
          <div className="permission-actions-bulk">
            <button type="button" onClick={() => alterarTodas(true)} disabled={salvando || bloqueado || editaveis.length === 0}>Marcar todos</button>
            <button type="button" onClick={() => alterarTodas(false)} disabled={salvando || bloqueado || editaveis.length === 0}>Desmarcar todos</button>
          </div>
          <p className="permission-actions-hint">Os botões em lote incluem todas as ações editáveis, mesmo as ocultas pela busca.</p>
          <div className="permission-actions-table-scroll" tabIndex={0} role="region" aria-label="Tabela de permissões por ação">
            <table className="permission-actions-table">
              <thead>
                <tr>
                  <th scope="col">Permissão</th>
                  {ACOES.map(acao => <th scope="col" key={acao.id}>{acao.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {filtrados.map(modulo => (
                  <tr key={modulo.id}>
                    <th scope="row">
                      {modulo.label}
                      {!modulo.protegido && <small>Controle por ação indisponível</small>}
                      {modulo.protegido && !modulosAtivos[modulo.id] && <small>Módulo desativado</small>}
                    </th>
                    {ACOES.map(acao => {
                      const chave = `${modulo.id}.${acao.id}`;
                      if (!modulo.protegido || !modulo.acoes.includes(acao.id)) {
                        return <td key={acao.id}><span aria-label={`${acao.label} não disponível para ${modulo.label}`}>—</span></td>;
                      }
                      const disponivel = editaveis.includes(chave);
                      const marcado = Object.hasOwn(mudancas, chave) ? mudancas[chave] : Boolean(dados.permissions[chave]);
                      const personalizado = Object.hasOwn(dados.overrides, chave);
                      return (
                        <td key={acao.id}>
                          <label className="permission-action-checkbox">
                            <input
                              type="checkbox"
                              aria-label={`${acao.label}: ${modulo.label}`}
                              checked={marcado}
                              disabled={!disponivel || bloqueado || salvando}
                              onChange={event => alterar(chave, event.target.checked)}
                            />
                          </label>
                          {personalizado && disponivel && (
                            <button
                              type="button"
                              className="permission-action-reset"
                              disabled={pendente || bloqueado || salvando}
                              onClick={() => gravar({ [chave]: null }, true)}
                              aria-label={`Restaurar e salvar padrão: ${acao.label}, ${modulo.label}`}
                            >
                              Padrão
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            {filtrados.length === 0 && <p className="permission-actions-empty">Nenhum módulo encontrado.</p>}
          </div>
          <p className="permission-actions-hint">“Padrão” restaura e salva a herança imediatamente; salve alterações pendentes antes de usá-lo.</p>
          <button type="button" className="permission-save permission-actions-save" disabled={!pendente || salvando || bloqueado} onClick={() => gravar(mudancas)}>
            {salvando ? <><Loader2 className="animate-spin" size={18} /> Salvando...</> : <><Save size={18} /> Salvar ações</>}
          </button>
        </>
      )}
    </section>
  );
}
