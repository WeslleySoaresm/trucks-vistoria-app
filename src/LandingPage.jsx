import { useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  MapPin,
  Menu,
  ShieldCheck,
  Truck,
  Users,
  WifiOff,
  X
} from 'lucide-react';

const PASSOS = [
  {
    titulo: 'Identifique o veículo',
    descricao: 'Informe a placa e o cliente antes de começar.'
  },
  {
    titulo: 'Registre as evidências',
    descricao: 'Tire as fotos obrigatórias e salve a localização.'
  },
  {
    titulo: 'Faça o checklist',
    descricao: 'Marque combustível, pneus, itens e avarias.'
  },
  {
    titulo: 'Acompanhe a equipe',
    descricao: 'Veja o status e a produtividade no painel.'
  },
  {
    titulo: 'Consulte o histórico',
    descricao: 'Encontre vistorias e exporte registros quando surgir uma dúvida.'
  }
];

const RECURSOS = [
  {
    icone: <ClipboardCheck size={22} />,
    titulo: 'Cadastro de vistorias',
    descricao: 'Fluxo guiado com validação de dados e evidências.'
  },
  {
    icone: <MapPin size={22} />,
    titulo: 'Fotos e localização',
    descricao: 'Evidências vinculadas ao registro e mapa para conferência.'
  },
  {
    icone: <WifiOff size={22} />,
    titulo: 'Operação offline',
    descricao: 'Rascunhos e vistorias podem aguardar o retorno da conexão.'
  },
  {
    icone: <Users size={22} />,
    titulo: 'Perfis e equipes',
    descricao: 'Permissões configuradas por função e empresa.'
  },
  {
    icone: <BarChart3 size={22} />,
    titulo: 'Painéis e produtividade',
    descricao: 'Indicadores de status, equipes e checklist veicular.'
  },
  {
    icone: <FileDown size={22} />,
    titulo: 'Histórico e exportação',
    descricao: 'Consulta de registros e exportação para Excel.'
  }
];

function CarroAnimado({ cor }) {
  return (
    <svg viewBox="0 0 180 92" aria-hidden="true">
      <path d="M18 24h96v36H18z" fill={cor} />
      <path d="M113 35h30l20 25h-50z" fill="#fff" />
      <path d="M121 39h18l14 18h-32z" fill="#dfe8ff" />
      <rect x="13" y="57" width="159" height="12" rx="6" fill="#d8d4e7" />
      <circle cx="43" cy="69" r="15" fill="#fff" stroke="#17132e" strokeWidth="7" />
      <circle cx="143" cy="69" r="15" fill="#fff" stroke="#17132e" strokeWidth="7" />
      <circle cx="43" cy="69" r="5" fill="#17132e" />
      <circle cx="143" cy="69" r="5" fill="#17132e" />
    </svg>
  );
}

export default function LandingPage({ onSolicitarDemo }) {
  const [menuAberto, setMenuAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [mensagem, setMensagem] = useState(null);
  const [formulario, setFormulario] = useState({
    nome: '',
    empresa: '',
    email: ''
  });

  const atualizarCampo = (campo, valor) => {
    setFormulario(atual => ({ ...atual, [campo]: valor }));
    setMensagem(null);
  };

  const solicitarDemo = async evento => {
    evento.preventDefault();
    setMensagem(null);

    if (typeof onSolicitarDemo !== 'function') {
      setMensagem({
        tipo: 'erro',
        texto: 'O envio será ativado quando o endpoint de demo for conectado na etapa de rotas.'
      });
      return;
    }

    setEnviando(true);
    try {
      await onSolicitarDemo({
        nome: formulario.nome.trim(),
        empresa: formulario.empresa.trim(),
        email: formulario.email.trim().toLowerCase()
      });
      setMensagem({
        tipo: 'sucesso',
        texto: 'Pedido enviado. Em breve a equipe entrará em contato.'
      });
      setFormulario({ nome: '', empresa: '', email: '' });
    } catch (error) {
      setMensagem({
        tipo: 'erro',
        texto: error?.message || 'Não foi possível enviar o pedido. Tente novamente.'
      });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main className="landing-page">
      <header className="landing-header">
        <a className="landing-brand" href="/" aria-label="Página inicial do CheckFrota">
          Check<span>Frota</span>
        </a>
        <button
          type="button"
          className="landing-menu-toggle"
          onClick={() => setMenuAberto(atual => !atual)}
          aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={menuAberto}
        >
          {menuAberto ? <X size={20} /> : <Menu size={20} />}
        </button>
        <nav className={menuAberto ? 'landing-nav is-open' : 'landing-nav'} aria-label="Navegação da página inicial">
          <a href="#percurso">Como funciona</a>
          <a href="#recursos">Recursos</a>
          <a href="#demo">Demo</a>
          <a className="landing-login-link" href="/login">Entrar</a>
        </nav>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="landing-eyebrow">
            <ShieldCheck size={17} /> Gestão de vistorias para equipes de campo
          </span>
          <h1>Cada veículo da frota,<br />vistoriado e registrado</h1>
          <p>Organize evidências, checklists, localização e histórico em uma operação simples de acompanhar.</p>
          <div className="landing-hero-actions">
            <a className="landing-button landing-button--primary" href="#demo">Pedir uma demo</a>
            <a className="landing-button landing-button--secondary" href="/login">Entrar</a>
          </div>
        </div>

        <div className="landing-road" aria-label="Quatro veículos em movimento na estrada">
          <div className="landing-road-lane">
            {['#5b36f0', '#f2b51d', '#55c987', '#4b82ff'].map(cor => (
              <div className="landing-truck" key={cor}>
                <CarroAnimado cor={cor} />
              </div>
            ))}
          </div>
          <div className="landing-road-markers" aria-hidden="true" />
        </div>
      </section>

      <section className="landing-section" id="percurso">
        <div className="landing-section-heading">
          <span className="landing-section-kicker">O fluxo operacional</span>
          <h2>O percurso de uma vistoria</h2>
          <p>Da identificação do veículo ao histórico, sem perder evidências pelo caminho.</p>
        </div>
        <ol className="landing-steps">
          {PASSOS.map((passo, indice) => (
            <li key={passo.titulo}>
              <span className="landing-step-number">{indice + 1}</span>
              <div>
                <h3>{passo.titulo}</h3>
                <p>{passo.descricao}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="landing-section landing-features-section" id="recursos">
        <div className="landing-section-heading">
          <span className="landing-section-kicker">Recursos que já fazem parte do sistema</span>
          <h2>Uma operação conectada de ponta a ponta</h2>
        </div>
        <div className="landing-features">
          {RECURSOS.map(recurso => (
            <article key={recurso.titulo}>
              <span className="landing-feature-icon">{recurso.icone}</span>
              <h3>{recurso.titulo}</h3>
              <p>{recurso.descricao}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-demo-section" id="demo">
        <div className="landing-demo-copy">
          <span className="landing-section-kicker">Conheça o CheckFrota</span>
          <h2>Leve o percurso para a sua frota</h2>
          <p>Deixe os dados para preparar uma demonstração. Nenhuma informação será enviada ao banco nesta tela pública.</p>
          <div className="landing-demo-points">
            <span><CheckCircle2 size={18} /> Demonstração com dados fictícios</span>
            <span><Truck size={18} /> Fluxo de operação completo</span>
          </div>
        </div>

        <form className="landing-demo-form" onSubmit={solicitarDemo}>
          <label>
            Nome
            <input
              type="text"
              value={formulario.nome}
              onChange={evento => atualizarCampo('nome', evento.target.value)}
              autoComplete="name"
              required
            />
          </label>
          <label>
            Empresa
            <input
              type="text"
              value={formulario.empresa}
              onChange={evento => atualizarCampo('empresa', evento.target.value)}
              autoComplete="organization"
              required
            />
          </label>
          <label>
            E-mail
            <input
              type="email"
              value={formulario.email}
              onChange={evento => atualizarCampo('email', evento.target.value)}
              autoComplete="email"
              required
            />
          </label>
          <button type="submit" disabled={enviando}>
            {enviando ? 'Enviando pedido...' : 'Pedir demo'}
          </button>
          {mensagem && (
            <p className={`landing-demo-feedback landing-demo-feedback--${mensagem.tipo}`} role={mensagem.tipo === 'erro' ? 'alert' : 'status'}>
              {mensagem.texto}
            </p>
          )}
        </form>
      </section>

      <footer className="landing-footer">
        <strong>CheckFrota</strong>
        <span>Vistorias veiculares para equipes de campo.</span>
        <a href="/login">Acessar sistema</a>
      </footer>
    </main>
  );
}

