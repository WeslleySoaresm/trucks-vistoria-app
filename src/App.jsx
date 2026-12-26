import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from './supabaseClient';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import Login from './Login';
import EsqueciSenha from './EsqueciSenha'; 
import FormVistoria from './FormVistoria';
import Dashboard from './Dashboard';
import DashboardFuncionario from './DashboardFuncionario';
import HistoricoVistorias from './HistoricoVistorias'; 
import Instrucoes from './Instrucoes';
import { LogOut, LayoutDashboard, ClipboardList, Trophy, HelpCircle, History, Database, Car, UserPlus, ShieldCheck } from 'lucide-react';
import DashboardGestor from './DashboardGestor';
import CheckCar from './CheckCar';

import FormCadastroUsuario from './FormCadastroUsuario';
import PermissoesRoles from './PermissoesRoles';
import { normalizarRole, permissoesPadrao } from './utils/permissions';

const abaSalva = () => {
  try {
    return localStorage.getItem('checkfrota:aba-atual') || 'nova';
  } catch {
    return 'nova';
  }
};

function TelaCarregamento({ mensagem }) {
  return (
    <div style={s.loadingScreen}>
      <div className="sync-loading-card" role="status" aria-live="polite">
        <p className="sync-loading-message">{mensagem}</p>
        <div
          className="sync-progress-track"
          role="progressbar"
          aria-label={mensagem}
        >
          <span className="sync-progress-bar" />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [abaAtiva, setAbaAtiva] = useState(abaSalva);
  const [telaRecuperacao, setTelaRecuperacao] = useState(false); 
  
  // 💾 ESTADO PARA O PERFIL OFICIAL DO POSTGRESQL (Evita injeções e gambiarras)
  const [perfilDb, setPerfilDb] = useState(null);
  const [carregandoPerfil, setCarregandoPerfil] = useState(false);
  const [permissoes, setPermissoes] = useState(permissoesPadrao('funcionario'));
  const [carregandoPermissoes, setCarregandoPermissoes] = useState(false);

  const [modoAtualizarSenha, setModoAtualizarSenha] = useState(false);
  const [novaSenha, setNovaSenha] = useState('');
  const [atualizando, setAtualizando] = useState(false);
  const emailAdmin = import.meta.env.VITE_EMAIL_AD || "";

  // 1. Ciclo de Vida: Monitoramento da Sessão de Autenticação
  useEffect(() => {
    document.documentElement.classList.add('notranslate');
    document.documentElement.setAttribute('lang', 'pt-BR');

    const meta = document.createElement('meta');
    meta.name = "google";
    meta.content = "notranslate";
    document.head.appendChild(meta);

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setCarregandoPermissoes(Boolean(session));
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      setSession(session);
      setCarregandoPermissoes(Boolean(session));
      
      if (event === 'SIGNED_OUT') {
        setPerfilDb(null); // Limpa o estado ao deslogar
        setPermissoes(permissoesPadrao('funcionario'));
      }

      if (event === 'PASSWORD_RECOVERY') {
        setModoAtualizarSenha(true);
      }
    });

    return () => {
      document.documentElement.classList.remove('notranslate');
      if (document.head.contains(meta)) {
        document.head.removeChild(meta);
      }
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const processarUrl = async (url) => {
      try {
        const parsed = new URL(url);
        const params = new URLSearchParams(parsed.hash.replace(/^#/, ''));
        const code = parsed.searchParams.get('code') || params.get('code');
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
          await Browser.close();
        } else if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken
          });
          if (error) throw error;
          await Browser.close();
        } else {
          return;
        }

        const tipo = parsed.searchParams.get('type') || params.get('type');
        if (tipo === 'recovery') setModoAtualizarSenha(true);
      } catch (error) {
        console.error('Falha ao restaurar a sessão de recuperação:', error);
      }
    };

    CapacitorApp.getLaunchUrl().then((result) => {
      if (result?.url) processarUrl(result.url);
    });

    let handle;
    CapacitorApp.addListener('appUrlOpen', ({ url }) => processarUrl(url))
      .then(listener => { handle = listener; });

    return () => handle?.remove();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('checkfrota:aba-atual', abaAtiva);
    } catch (error) {
      console.warn('Não foi possível salvar a tela atual:', error);
    }
  }, [abaAtiva]);

  // 2. Sincronização Arquitetural: Busca o Perfil Real no Banco Local pelo E-mail logado
  useEffect(() => {
    async function carregarPerfilUsuario() {
      if (!session?.user?.email) return;

      setCarregandoPerfil(true);
      try {
        const emailSanitizado = session.user.email.toLowerCase().trim();
        // Chamada ao novo endpoint limpo da API
        const response = await fetch(`https://trucks-vistoria-app-1.onrender.com/api/usuario/perfil?email=${emailSanitizado}`);
        
        if (response.ok) {
          const dadosUsuario = await response.json();
          setPerfilDb(dadosUsuario);
        } else {
          console.warn("Usuário autenticado, mas não localizado na base local do PostgreSQL.");
        }
      } catch (error) {
        console.error("Erro de conexão ao sincronizar perfil com a API local:", error);
      } finally {
        setCarregandoPerfil(false);
      }
    }

    carregarPerfilUsuario();
  }, [session]);

  const rolePerfil = normalizarRole(perfilDb?.tipoUsuario || perfilDb?.cargo);
  const roleCargo = normalizarRole(perfilDb?.cargo);
  const roleAtual = rolePerfil === 'admin' || roleCargo === 'admin'
    ? 'admin'
    : perfilDb
      ? normalizarRole(perfilDb.tipoUsuario || perfilDb.cargo)
      : session?.user?.email?.toLowerCase().trim() === (emailAdmin ? emailAdmin.toLowerCase().trim() : '')
        ? 'admin'
        : 'funcionario';
  const isPlatformAdmin = Boolean(perfilDb) && roleAtual === 'admin';
  const isAdmin = roleAtual === 'admin' || roleAtual === 'gestor';
  const podeAcessar = useCallback(modulo => Boolean(permissoes[modulo]), [permissoes]);

  const carregarPermissoes = useCallback(async () => {
    if (!session) {
      setPermissoes(permissoesPadrao('funcionario'));
      return;
    }

    setCarregandoPermissoes(true);
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (!data.session?.access_token) throw new Error('Sessão sem token de acesso.');

      const response = await fetch('https://trucks-vistoria-app-1.onrender.com/api/usuario/permissoes', {
        headers: { Authorization: `Bearer ${data.session.access_token}` }
      });

      if (!response.ok) {
        throw new Error(await response.text() || 'Não foi possível sincronizar as permissões.');
      }

      const payload = await response.json();
      const roleServidor = payload.role === 'admin' ? 'admin' : roleAtual;
      setPermissoes(
        roleServidor === 'admin'
          ? permissoesPadrao('admin')
          : { ...permissoesPadrao(roleServidor), ...(payload.permissions || {}) }
      );
    } catch (error) {
      console.warn('Permissões remotas indisponíveis; usando os acessos padrão do perfil:', error);
      setPermissoes(permissoesPadrao(roleAtual));
    } finally {
      setCarregandoPermissoes(false);
    }
  }, [roleAtual, session]);

  useEffect(() => {
    if (!session || carregandoPerfil) return;
    const timer = window.setTimeout(carregarPermissoes, 0);
    return () => window.clearTimeout(timer);
  }, [session, carregandoPerfil, carregarPermissoes]);

  useEffect(() => {
    if (carregandoPermissoes) return;
    const modulos = Object.entries(permissoes)
      .filter(([, permitido]) => permitido)
      .map(([modulo]) => modulo);
    if (modulos.includes(abaAtiva) || abaAtiva === 'dev_cadastro') return;

    const primeiraTela = ['nova', 'admin', 'dados', 'meta', 'historico', 'checkcar', 'ajuda']
      .find(modulo => permissoes[modulo]);
    if (!primeiraTela) return;
    const timer = window.setTimeout(() => setAbaAtiva(primeiraTela), 0);
    return () => window.clearTimeout(timer);
  }, [abaAtiva, carregandoPermissoes, permissoes]);

  const handleAtualizarSenha = async (e) => {
    e.preventDefault();
    if (novaSenha.length < 6) {
      alert("A senha deve ter no mínimo 6 caracteres.");
      return;
    }
    setAtualizando(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: novaSenha });
      if (error) throw error;
      alert("Senha updated com sucesso!");
      setModoAtualizarSenha(false);
      setNovaSenha('');
    } catch (error) {
      alert("Erro ao atualizar senha: " + error.message);
    } finally {
      setAtualizando(false);
    }
  };

  if (loading) return <TelaCarregamento mensagem="Iniciando sistema..." />;
  if (carregandoPerfil || (session && carregandoPermissoes)) return <TelaCarregamento mensagem="Sincronizando dados e acessos..." />;

  if (modoAtualizarSenha) {
    return (
      <div style={s.loadingScreen}>
        <form onSubmit={handleAtualizarSenha} style={{ background: 'var(--surface-glass)', padding: '30px', borderRadius: '20px', maxWidth: '400px', width: '100%', border: '1px solid rgba(255,255,255,0.05)' }}>
          <h2 style={{ marginBottom: '10px', color: '#fff', fontSize: '24px', fontWeight: 'bold' }}>Definir Nova Senha</h2>
          <p style={{ color: '#94a3b8', fontSize: '14px', marginBottom: '20px', lineHeight: '1.5' }}>Digite a sua nova senha de acesso abaixo.</p>
          <input
            type="password"
            placeholder="No mínimo 6 caracteres"
            value={novaSenha}
            onChange={(e) => setNovaSenha(e.target.value)}
            required
            style={{ width: '100%', padding: '12px 16px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.1)', background: 'var(--surface)', color: '#fff', marginBottom: '20px', boxSizing: 'border-box', fontSize: '15px', outline: 'none' }}
          />
          <button type="submit" disabled={atualizando} style={{ width: '100%', padding: '14px', backgroundColor: '#3182ce', color: '#fff', border: 'none', borderRadius: '10px', fontWeight: 'bold', cursor: 'pointer', fontSize: '14px' }}>
            {atualizando ? "SALVANDO..." : "ATUALIZAR SENHA"}
          </button>
        </form>
      </div>
    );
  }

  if (!session) {
    if (telaRecuperacao) {
      return <EsqueciSenha aoVoltar={() => setTelaRecuperacao(false)} />;
    }
    return <Login aoEsquecerSenha={() => setTelaRecuperacao(true)} />;
  }

  const userEmail = session?.user?.email ? session.user.email.toLowerCase().trim() : "";
  
  // 🔐 Validação de Regras Administrativas baseadas no perfil real retornado do banco
  return (
    <div style={s.appWrapper} className="app-shell">
      {/* HEADER PREMIUM */}
      <header style={s.header} className="app-header">
        <div style={s.userInfo}>
          <div className="app-brand-row">
            <span className="app-brand-mark">CF</span>
            <div>
              <span className="app-brand">CHECK<span>FROTA</span></span>
              <span style={s.userEmailText} className="app-user-email">
                {perfilDb?.empresaNome?.toUpperCase() || "Operações de frota"}
              </span>
            </div>
          </div>
          <span className={`app-role-badge ${isAdmin ? 'app-role-badge--admin' : ''}`}>
            {isPlatformAdmin ? "ADMINISTRADOR" : isAdmin ? "GESTOR" : "EQUIPE"} · {userEmail}
          </span>
        </div>
        
        <button 
          type="button"
          onClick={async () => await supabase.auth.signOut()} 
          style={s.btnLogout}
          className="app-logout"
          aria-label="Sair do sistema"
        >
          <LogOut size={16} />
          Sair
        </button>
      </header>

      {/* NAVEGAÇÃO ESTILO TABS MODERNAS */}
      <nav style={s.nav} className="app-nav">
        {podeAcessar('nova') && <button
          onClick={() => setAbaAtiva('nova')} 
          style={abaAtiva === 'nova' ? s.tabActive : s.tab}
          className={abaAtiva === 'nova' ? 'app-nav-item is-active' : 'app-nav-item'}
          type="button"
        >
          <ClipboardList size={18} />
          Nova
        </button>}

        {isAdmin && (
          <>
            {podeAcessar('admin') && <button
              onClick={() => setAbaAtiva('admin')} 
              style={abaAtiva === 'admin' ? s.tabActive : s.tab}
              className={abaAtiva === 'admin' ? 'app-nav-item is-active' : 'app-nav-item'}
              type="button"
            >
              <LayoutDashboard size={18} />
              Painel
            </button>}
            
            {podeAcessar('dados') && <button
              onClick={() => setAbaAtiva('dados')} 
              style={abaAtiva === 'dados' ? s.tabActive : s.tab}
              className={abaAtiva === 'dados' ? 'app-nav-item is-active' : 'app-nav-item'}
              type="button"
            >
              <Database size={18} />
              Gestão Dados
            </button>}
          </>
        )}

        {!isAdmin && (
          <>
            {podeAcessar('meta') && <button
              onClick={() => setAbaAtiva('meta')} 
              style={abaAtiva === 'meta' ? s.tabActive : s.tab}
              className={abaAtiva === 'meta' ? 'app-nav-item is-active' : 'app-nav-item'}
              type="button"
            >
              <Trophy size={18} />
              Meta
            </button>}
            {podeAcessar('historico') && <button
              onClick={() => setAbaAtiva('historico')} 
              style={abaAtiva === 'historico' ? s.tabActive : s.tab}
              className={abaAtiva === 'historico' ? 'app-nav-item is-active' : 'app-nav-item'}
              type="button"
            >
              <History size={18} />
              Histórico
            </button>}
          </>
        )}
        
        {podeAcessar('checkcar') && <button type="button" className={abaAtiva === 'checkcar' ? 'app-nav-item is-active' : 'app-nav-item'} onClick={() => setAbaAtiva('checkcar')} style={abaAtiva === 'checkcar' ? s.tabActive : s.tab}>
          <Car size={18} /> CheckCar
        </button>}

        {/* ABA DO CHAT: Visível para toda a operação mapeada */}
       {/* <button 
          onClick={() => setAbaAtiva('chat')} 
          style={abaAtiva === 'chat' ? s.tabActive : s.tab}
        >
          <MessageSquare size={18} />
          Chat Interno
        </button>}

        {isPlatformAdmin && <button
          onClick={() => setAbaAtiva('permissoes')}
          style={abaAtiva === 'permissoes' ? s.tabActive : s.tab}
          className={abaAtiva === 'permissoes' ? 'app-nav-item is-active' : 'app-nav-item'}
          type="button"
        >
          <ShieldCheck size={18} />
          Acessos
        </button>}

        {/* 🔒 ABA EXCLUSIVA DO DESENVOLVEDOR MASTER */}
        {userEmail === "correweslleysoares@gmail.com" && (
          <button 
            onClick={() => setAbaAtiva('dev_cadastro')} 
            style={abaAtiva === 'dev_cadastro' ? s.tabActive : s.tab}
            className={abaAtiva === 'dev_cadastro' ? 'app-nav-item is-active' : 'app-nav-item'}
            type="button"
          >
            <UserPlus size={18} />
            Cadastrar Usuário
          </button>
        )}

        {podeAcessar('ajuda') && <button
          onClick={() => setAbaAtiva('ajuda')} 
          style={abaAtiva === 'ajuda' ? s.tabActive : s.tab}
          className={abaAtiva === 'ajuda' ? 'app-nav-item is-active' : 'app-nav-item'}
          type="button"
        >
          <HelpCircle size={18} />
          Ajuda
        </button>}
      </nav>

      {/* CONTEÚDO PRINCIPAL */}
      <main style={s.mainContent} className="app-content">
        {abaAtiva === 'nova' && podeAcessar('nova') && <FormVistoria user={session.user} />}

        {abaAtiva === 'admin' && isAdmin && podeAcessar('admin') && (
          <div key="admin-view">
            <DashboardGestor />
          </div>
        )}

        {abaAtiva === 'dados' && isAdmin && podeAcessar('dados') && (
          <div key="dados-view">
            <Dashboard />
          </div>
        )}
        
        {abaAtiva === 'checkcar' && podeAcessar('checkcar') && <CheckCar user={session.user} />}
        
        {abaAtiva === 'meta' && !isAdmin && podeAcessar('meta') && <DashboardFuncionario user={session.user} />}

        {abaAtiva === 'historico' && !isAdmin && podeAcessar('historico') && (
          <HistoricoVistorias user={session.user} />
        )}

       

        {/* 🔒 RENDERIZAÇÃO EXCLUSIVA DO FORMULÁRIO DE CADASTRO */}
        {abaAtiva === 'dev_cadastro' && userEmail === "correweslleysoares@gmail.com" && (
          <FormCadastroUsuario />
        )}
        
        {abaAtiva === 'permissoes' && isPlatformAdmin && (
          <PermissoesRoles onAtualizar={carregarPermissoes} />
        )}

        {abaAtiva === 'ajuda' && podeAcessar('ajuda') && <Instrucoes />}

        {!Object.values(permissoes).some(Boolean) && (
          <section className="access-empty-state" role="status">
            <ShieldCheck size={32} />
            <h2>Nenhum módulo liberado</h2>
            <p>Solicite ao administrador que revise os acessos do seu perfil.</p>
          </section>
        )}
      </main>
    </div>
  );
}

const s = {
  appWrapper: { minHeight: '100vh', backgroundColor: 'var(--app-bg)', display: 'flex', flexDirection: 'column', fontFamily: '"Inter", sans-serif' },
  loadingScreen: { minHeight: '100svh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', boxSizing: 'border-box', backgroundColor: 'var(--app-bg)', color: 'var(--text)', fontSize: '18px' },
  header: { background: 'var(--surface-glass)', backdropFilter: 'blur(10px)', borderBottom: '1px solid rgba(255, 255, 255, 0.05)', padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 100 },
  userInfo: { display: 'flex', flexDirection: 'column', gap: '4px' },
  userEmailText: { color: '#a0aec0', fontSize: '13px', fontWeight: '500' },
  badge: { fontSize: '10px', color: '#fff', padding: '2px 8px', borderRadius: '6px', fontWeight: '900', width: 'fit-content', letterSpacing: '0.5px' },
  btnLogout: { background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.2)', padding: '8px 16px', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px', transition: 'all 0.2s' },
  nav: { display: 'flex', background: 'var(--surface-glass)', padding: '8px', margin: '15px', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.05)', gap: '8px', overflowX: 'auto' },
  tab: { flex: 1, padding: '12px', border: 'none', background: 'transparent', color: '#718096', fontWeight: '700', cursor: 'pointer', borderRadius: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px', fontSize: '11px', transition: 'all 0.3s', minWidth: '60px' },
  tabActive: { flex: 1, padding: '12px', border: 'none', background: '#3182ce', color: '#fff', fontWeight: '700', cursor: 'pointer', borderRadius: '12px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px', fontSize: '11px', boxShadow: '0 4px 15px rgba(49, 130, 206, 0.4)', transition: 'all 0.3s', minWidth: '60px' },
  mainContent: { padding: '0 15px 30px 15px', flex: 1, maxWidth: '1200px', width: '100%', margin: '0 auto', boxSizing: 'border-box' }
};