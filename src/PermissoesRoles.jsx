import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, Loader2, RefreshCw, Save, ShieldCheck } from 'lucide-react';
import { supabase } from './supabaseClient';
import { MODULOS } from './utils/permissions';

import { API_URL } from './utils/api';
import AsyncState from './components/AsyncState';
import { SkeletonCards } from './components/Skeleton';
const ROLES = [
  { id: 'gestor', title: 'Gestor', description: 'Gestão operacional e painéis' },
  { id: 'funcionario', title: 'Funcionário', description: 'Execução das vistorias' }
];

async function authorizationHeader() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!data.session?.access_token) throw new Error('Sessão inválida. Entre novamente.');
  return { Authorization: `Bearer ${data.session.access_token}` };
}

function PermissoesPorPerfil({ onAtualizar }) {
  const [matriz, setMatriz] = useState({});
  const [empresa, setEmpresa] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState('');
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const headers = await authorizationHeader();
      const response = await fetch(`${API_URL}/usuario/permissoes/roles`, { headers });
      if (!response.ok) {
        const detalhe = await response.text();
        if (response.status === 404) {
          throw new Error('A API publicada ainda não recebeu a atualização de permissões. Planeje o backup e a atualização do backend e do banco antes de publicar.');
        }
        throw new Error(detalhe || 'Não foi possível carregar a matriz de acessos.');
      }

      const data = await response.json();
      setMatriz(data.roles || {});
      setEmpresa(data.empresaNome || '');
    } catch (error) {
      setErro(error.message || 'Falha ao carregar as permissões.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(carregar, 0);
    return () => window.clearTimeout(timer);
  }, [carregar]);

  const alterar = (role, modulo) => {
    setSucesso('');
    setMatriz(atual => ({
      ...atual,
      [role]: {
        ...atual[role],
        [modulo]: !atual[role]?.[modulo]
      }
    }));
  };

  const salvar = async role => {
    setSalvando(role);
    setErro('');
    setSucesso('');
    try {
      const headers = await authorizationHeader();
      const response = await fetch(`${API_URL}/usuario/permissoes/roles/${role}`, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ permissions: matriz[role] })
      });

      if (!response.ok) {
        const detalhe = await response.text();
        throw new Error(detalhe || 'Não foi possível salvar as permissões.');
      }

      setSucesso(`Acessos de ${role} atualizados.`);
      await onAtualizar?.();
    } catch (error) {
      setErro(error.message || 'Falha ao salvar as permissões.');
    } finally {
      setSalvando('');
    }
  };

  if (carregando) {
    return (
      <section className="permissions-panel" aria-busy="true">
        <SkeletonCards count={2} columns={2} />
      </section>
    );
  }

  if (erro && Object.keys(matriz).length === 0) {
    return (
      <section className="permissions-panel">
        <AsyncState
          type="error"
          title="Não foi possível carregar as permissões"
          message={erro}
          onRetry={carregar}
        />
      </section>
    );
  }

  return (
    <section className="permissions-panel">
      <header className="permissions-header">
        <div className="permissions-heading">
          <span className="permissions-icon"><ShieldCheck size={24} /></span>
          <div>
            <p className="permissions-eyebrow">Administração</p>
            <h2>Acessos por perfil</h2>
            <p>Defina quais módulos cada perfil pode visualizar em {empresa || 'sua empresa'}.</p>
          </div>
        </div>
        <button type="button" className="permissions-refresh" onClick={carregar}>
          <RefreshCw size={17} /> Atualizar
        </button>
      </header>

      {erro && (
        <div className="permissions-message permissions-message--error" role="alert">
          <AlertTriangle size={18} /> {erro}
        </div>
      )}
      {sucesso && (
        <div className="permissions-message permissions-message--success" role="status">
          <Check size={18} /> {sucesso}
        </div>
      )}

      <div className="permissions-grid">
        {ROLES.map(role => (
          <article className="permission-role-card" key={role.id}>
            <div className="permission-role-card__header">
              <div>
                <h3>{role.title}</h3>
                <p>{role.description}</p>
              </div>
              <span className="permission-count">
                {Object.values(matriz[role.id] || {}).filter(Boolean).length} módulos
              </span>
            </div>

            <div className="permission-modules">
              {Object.entries(MODULOS)
                .filter(([modulo]) => modulo !== 'permissoes')
                .map(([modulo, label]) => (
                  <label className="permission-toggle-row" key={modulo}>
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      role="switch"
                      checked={Boolean(matriz[role.id]?.[modulo])}
                      onChange={() => alterar(role.id, modulo)}
                    />
                    <span className="permission-switch" aria-hidden="true" />
                  </label>
                ))}
            </div>

            <button
              type="button"
              className="permission-save"
              disabled={salvando === role.id}
              onClick={() => salvar(role.id)}
            >
              {salvando === role.id
                ? <><Loader2 className="animate-spin" size={18} /> Salvando...</>
                : <><Save size={18} /> Salvar acessos de {role.title}</>}
            </button>
          </article>
        ))}
      </div>

      <div className="permissions-note">
        O perfil administrador mantém acesso irrestrito à estrutura da empresa.
        Alterações são aplicadas aos usuários do perfil na próxima sincronização.
      </div>
    </section>
  );
}

function PermissoesPorUsuario({ onPendente, onSalvando }) {
  const [usuarios, setUsuarios] = useState([]);
  const [usuarioId, setUsuarioId] = useState('');
  const [detalhes, setDetalhes] = useState(null);
  const [ajustes, setAjustes] = useState({});
  const [alteracoes, setAlteracoes] = useState({});
  const [carregandoLista, setCarregandoLista] = useState(true);
  const [carregandoDetalhes, setCarregandoDetalhes] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erroLista, setErroLista] = useState('');
  const [erroDetalhes, setErroDetalhes] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [versaoLista, setVersaoLista] = useState(0);
  const [versaoDetalhes, setVersaoDetalhes] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const carregar = async () => {
      setCarregandoLista(true);
      setErroLista('');
      try {
        const headers = await authorizationHeader();
        const response = await fetch(`${API_URL}/usuario/permissoes/usuarios`, {
          headers,
          signal: controller.signal
        });
        if (!response.ok) {
          if (response.status === 404) {
            throw new Error('A API publicada ainda não possui permissões individuais. A atualização do backend e do banco precisa ser planejada antes da publicação.');
          }
          throw new Error(await response.text() || 'Não foi possível carregar os usuários.');
        }
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error('A lista de usuários recebida é inválida.');
        if (!controller.signal.aborted) setUsuarios(data);
      } catch (error) {
        if (!controller.signal.aborted) setErroLista(error.message || 'Falha ao carregar os usuários.');
      } finally {
        if (!controller.signal.aborted) setCarregandoLista(false);
      }
    };

    carregar();
    return () => controller.abort();
  }, [versaoLista]);

  useEffect(() => {
    if (!usuarioId) return;
    const controller = new AbortController();
    const carregar = async () => {
      setCarregandoDetalhes(true);
      setErroDetalhes('');
      setDetalhes(null);
      try {
        const headers = await authorizationHeader();
        const response = await fetch(`${API_URL}/usuario/permissoes/usuarios/${usuarioId}`, {
          headers,
          signal: controller.signal
        });
        if (!response.ok) throw new Error(await response.text() || 'Não foi possível carregar os acessos do usuário.');
        const data = await response.json();
        if (!data.usuario || !data.inheritedPermissions || !data.overrides || !Array.isArray(data.editableModules)) {
          throw new Error('As permissões recebidas são inválidas.');
        }
        if (!controller.signal.aborted) {
          setDetalhes(data);
          setAjustes(data.overrides);
          setAlteracoes({});
        }
      } catch (error) {
        if (!controller.signal.aborted) setErroDetalhes(error.message || 'Falha ao carregar os acessos.');
      } finally {
        if (!controller.signal.aborted) setCarregandoDetalhes(false);
      }
    };

    carregar();
    return () => controller.abort();
  }, [usuarioId, versaoDetalhes]);

  const haAlteracoes = Object.keys(alteracoes).length > 0;

  const selecionarUsuario = event => {
    if (haAlteracoes && !window.confirm('Descartar as alterações não salvas?')) return;
    setUsuarioId(event.target.value);
    setDetalhes(null);
    setCarregandoDetalhes(false);
    setAjustes({});
    setAlteracoes({});
    onPendente(false);
    setErroDetalhes('');
    setSucesso('');
  };

  const alterar = (modulo, valor) => {
    setAjustes(atuais => {
      const novos = { ...atuais };
      if (valor === null) delete novos[modulo];
      else novos[modulo] = valor;
      return novos;
    });
    setAlteracoes(atuais => ({ ...atuais, [modulo]: valor }));
    onPendente(true);
    setSucesso('');
  };

  const salvar = async () => {
    setSalvando(true);
    onSalvando(true);
    setErroDetalhes('');
    setSucesso('');
    try {
      const headers = await authorizationHeader();
      const response = await fetch(`${API_URL}/usuario/permissoes/usuarios/${usuarioId}`, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ permissions: alteracoes })
      });
      if (!response.ok) throw new Error(await response.text() || 'Não foi possível salvar os acessos.');
      setAlteracoes({});
      onPendente(false);
      setSucesso('Acessos individuais salvos. A atualização será aplicada na próxima sincronização do usuário.');
    } catch (error) {
      setErroDetalhes(error.message || 'Falha ao salvar os acessos.');
    } finally {
      setSalvando(false);
      onSalvando(false);
    }
  };

  if (carregandoLista) {
    return <div aria-busy="true"><SkeletonCards count={1} columns={1} /></div>;
  }

  if (erroLista) {
    return <AsyncState type="error" title="Não foi possível carregar os usuários" message={erroLista} onRetry={() => setVersaoLista(versao => versao + 1)} />;
  }

  if (usuarios.length === 0) {
    return <AsyncState title="Nenhum usuário encontrado" message="Os usuários da sua empresa aparecerão aqui." />;
  }

  return (
    <div className="permissions-users">
      <label className="permissions-user-picker">
        <span>Selecione um usuário</span>
        <select value={usuarioId} onChange={selecionarUsuario} disabled={salvando}>
          <option value="">Escolha um usuário</option>
          {usuarios.map(usuario => (
            <option key={usuario.id} value={usuario.id}>
              {usuario.nome} — {usuario.email}
            </option>
          ))}
        </select>
      </label>

      {carregandoDetalhes && <div aria-busy="true"><SkeletonCards count={1} columns={1} /></div>}
      {erroDetalhes && (
        <div className="permissions-message permissions-message--error" role="alert">
          <AlertTriangle size={18} />
          <span>{erroDetalhes}</span>
          {!detalhes && <button type="button" onClick={() => setVersaoDetalhes(versao => versao + 1)}>Tentar novamente</button>}
        </div>
      )}
      {sucesso && <div className="permissions-message permissions-message--success" role="status"><Check size={18} /> {sucesso}</div>}

      {detalhes && (
        <article className="permission-role-card permissions-user-card">
          <div className="permission-role-card__header">
            <div>
              <h3>{detalhes.usuario.nome}</h3>
              <p>{detalhes.usuario.email} · {detalhes.usuario.role === 'admin' ? 'Administrador' : detalhes.usuario.role === 'gestor' ? 'Gestor' : 'Funcionário'}</p>
            </div>
          </div>
          {detalhes.usuario.role === 'admin' ? (
            <p className="permissions-user-explanation">Administradores mantêm seus acessos e não podem ser alterados individualmente.</p>
          ) : (
            <>
              <p className="permissions-user-explanation">Ative ou bloqueie cada módulo. Use “Padrão do perfil” para desfazer um ajuste individual.</p>
              <div className="permission-modules">
                {Object.entries(MODULOS).filter(([modulo]) => modulo !== 'permissoes').map(([modulo, label]) => {
                  const disponivel = detalhes.editableModules.includes(modulo)
                    && !(detalhes.usuario.role === 'funcionario' && ['admin', 'dados'].includes(modulo))
                    && !(detalhes.usuario.role === 'gestor' && ['meta', 'historico'].includes(modulo));
                  const personalizado = Object.hasOwn(ajustes, modulo);
                  const ativo = personalizado ? ajustes[modulo] : detalhes.inheritedPermissions[modulo];
                  return (
                    <div className="permission-user-row" key={modulo}>
                      <div className="permission-user-description">
                        <span>{label}</span>
                        <small>{!disponivel ? 'Indisponível para este perfil até a proteção dos dados' : personalizado ? 'Ajuste individual' : 'Padrão do perfil'}</small>
                      </div>
                      <div className="permission-user-actions">
                        {personalizado && disponivel && (
                          <button type="button" className="permission-reset" onClick={() => alterar(modulo, null)} disabled={salvando}>
                            Padrão do perfil
                          </button>
                        )}
                        <label className="permission-toggle-row permission-user-switch">
                          <input
                            type="checkbox"
                            role="switch"
                            aria-label={`${label} para ${detalhes.usuario.nome}`}
                            checked={disponivel && Boolean(ativo)}
                            disabled={!disponivel || salvando}
                            onChange={event => alterar(modulo, event.target.checked)}
                          />
                          <span className="permission-switch" aria-hidden="true" />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
              <button type="button" className="permission-save" disabled={salvando || !haAlteracoes} onClick={salvar}>
                {salvando ? <><Loader2 className="animate-spin" size={18} /> Salvando...</> : <><Save size={18} /> Salvar acessos do usuário</>}
              </button>
            </>
          )}
        </article>
      )}
    </div>
  );
}

export default function PermissoesRoles({ onAtualizar }) {
  const [modo, setModo] = useState('usuario');
  const [pendente, setPendente] = useState(false);
  const [salvandoUsuario, setSalvandoUsuario] = useState(false);
  const [perfilAberto, setPerfilAberto] = useState(false);

  const mudarModo = proximoModo => {
    if (modo === proximoModo) return;
    if (pendente && !window.confirm('Descartar as alterações não salvas?')) return;
    setPendente(false);
    if (proximoModo === 'perfil') setPerfilAberto(true);
    setModo(proximoModo);
  };

  return (
    <section className="permissions-panel">
      <div className="permissions-heading">
        <span className="permissions-icon"><ShieldCheck size={24} /></span>
        <div>
          <p className="permissions-eyebrow">Administração</p>
          <h2>Controle de acessos</h2>
          <p>Defina o que cada pessoa da sua empresa pode visualizar.</p>
        </div>
      </div>
      <div className="permissions-tabs" role="group" aria-label="Tipo de controle de acessos">
        <button type="button" aria-pressed={modo === 'usuario'} disabled={salvandoUsuario} onClick={() => mudarModo('usuario')}>Por usuário</button>
        <button type="button" aria-pressed={modo === 'perfil'} disabled={salvandoUsuario} onClick={() => mudarModo('perfil')}>Por perfil</button>
      </div>
      {modo === 'usuario' && <PermissoesPorUsuario onPendente={setPendente} onSalvando={setSalvandoUsuario} />}
      {perfilAberto && <div hidden={modo !== 'perfil'}><PermissoesPorPerfil onAtualizar={onAtualizar} /></div>}
      <div className="permissions-note">
        O menu não substitui a proteção dos dados no servidor. A liberação de módulos fora do perfil atual depende dessa proteção.
      </div>
    </section>
  );
}
