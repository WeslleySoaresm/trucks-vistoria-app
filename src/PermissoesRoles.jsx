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

export default function PermissoesRoles({ onAtualizar }) {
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
          throw new Error('A API publicada ainda não recebeu a atualização de permissões. Publique o backend e aplique a migration.');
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
