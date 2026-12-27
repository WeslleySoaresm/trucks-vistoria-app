import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CarFront,
  CheckCircle2,
  Gauge,
  RefreshCw,
  ShieldX,
  Wrench
} from 'lucide-react';
import { supabase } from './supabaseClient';
import { API_URL } from './utils/api';
import AsyncState from './components/AsyncState';
import { SkeletonCards, SkeletonTable } from './components/Skeleton';
import { normalizarAvarias } from './utils/checkcarAvarias';

function jsonSeguro(valor) {
  if (!valor) return {};
  if (typeof valor === 'object') return valor;
  try {
    return JSON.parse(valor);
  } catch {
    return {};
  }
}

function primeiroValor(objeto, ...chaves) {
  for (const chave of chaves) {
    if (objeto?.[chave] !== undefined && objeto[chave] !== null) return objeto[chave];
  }
  return undefined;
}

function normalizarRegistro(registro) {
  return {
    ...registro,
    placa: String(primeiroValor(registro, 'placa', 'Placa') || 'S/N').toUpperCase(),
    cliente: String(primeiroValor(registro, 'cliente', 'Cliente') || 'Não informado'),
    modelo: String(primeiroValor(registro, 'modelo', 'Modelo') || 'Não informado'),
    cor: String(primeiroValor(registro, 'cor', 'Cor') || 'N/D'),
    ano: String(primeiroValor(registro, 'ano', 'Ano') || 'N/D'),
    km: String(primeiroValor(registro, 'km', 'Km') || 'N/D'),
    telefone: String(primeiroValor(registro, 'telefone', 'Telefone') || 'Sem contato'),
    observacoes: String(primeiroValor(registro, 'observacoes', 'Observacoes') || ''),
    avarias: normalizarAvarias(primeiroValor(registro, 'avariasCarroJson', 'AvariasCarroJson')),
    checklist: jsonSeguro(primeiroValor(registro, 'checklistItensJson', 'ChecklistItensJson')),
    pneus: jsonSeguro(primeiroValor(registro, 'pneusJson', 'PneusJson')),
    combustivel: String(primeiroValor(registro, 'nivelCombustivel', 'NivelCombustivel') || 'N/D')
  };
}

function StatusIcon({ status }) {
  if (status === 'aprovado') return <CheckCircle2 size={16} />;
  if (status === 'atencao') return <AlertTriangle size={16} />;
  return <ShieldX size={16} />;
}

export default function ChecklistKpis() {
  const [registros, setRegistros] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro('');
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (!data.session?.access_token) throw new Error('Sessão inválida. Entre novamente.');

      const response = await fetch(`${API_URL}/CheckCar/analytics`, {
        headers: { Authorization: `Bearer ${data.session.access_token}` }
      });
      if (!response.ok) {
        const detalhe = await response.text();
        const mensagemSegura = detalhe && !detalhe.includes('System.')
          ? detalhe
          : 'Não foi possível carregar os dados do checklist.';
        throw new Error(mensagemSegura);
      }

      const payload = await response.json();
      setRegistros((Array.isArray(payload) ? payload : []).map(normalizarRegistro));
    } catch (error) {
      setErro(error.message || 'Falha ao carregar os KPIs.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(carregar, 0);
    return () => window.clearTimeout(timer);
  }, [carregar]);

  const metricas = useMemo(() => {
    const aprovados = registros.reduce((total, item) =>
      total + Object.values(item.checklist).filter(valor => valor === 'S').length, 0);
    const atencao = registros.reduce((total, item) =>
      total + Object.values(item.checklist).filter(valor => valor === 'I').length, 0);
    const reprovados = registros.reduce((total, item) =>
      total + Object.values(item.checklist).filter(valor => ['N', 'A', 'M'].includes(valor)).length, 0);
    const totalItens = aprovados + atencao + reprovados;
    const avarias = registros.reduce((total, item) => total + item.avarias.length, 0);
    const pneusPreenchidos = registros.reduce((total, item) =>
      total + Object.values(item.pneus)
        .filter(pneu => pneu?.marca || pneu?.estado || pneu?.Marca || pneu?.Estado).length, 0);
    const combustivel = registros.reduce((acc, item) => {
      acc[item.combustivel] = (acc[item.combustivel] || 0) + 1;
      return acc;
    }, {});
    const itensProblematicos = {};

    registros.forEach(registro => {
      Object.entries(registro.checklist).forEach(([item, status]) => {
        if (status !== 'S') itensProblematicos[item] = (itensProblematicos[item] || 0) + 1;
      });
    });

    return {
      total: registros.length,
      placas: new Set(registros.map(item => item.placa)).size,
      clientes: new Set(registros.map(item => item.cliente.toUpperCase())).size,
      comObservacoes: registros.filter(item => item.observacoes.trim()).length,
      veiculosComAvaria: registros.filter(item => item.avarias.length > 0).length,
      avarias,
      aprovados,
      atencao,
      reprovados,
      pneusPreenchidos,
      taxaAprovacao: totalItens ? Math.round((aprovados / totalItens) * 100) : 0,
      combustivel,
      topProblemas: Object.entries(itensProblematicos).sort((a, b) => b[1] - a[1]).slice(0, 5)
    };
  }, [registros]);

  if (carregando) {
    return (
      <section className="checklist-analytics" aria-busy="true">
        <SkeletonCards count={7} />
        <div style={{ marginTop: 24 }}>
          <SkeletonTable rows={5} columns={5} label="Carregando indicadores dos checklists" />
        </div>
      </section>
    );
  }

  if (erro) {
    return (
      <AsyncState
        type="error"
        title="Não foi possível carregar os KPIs"
        message={erro}
        onRetry={carregar}
      />
    );
  }

  return (
    <section className="checklist-analytics">
      <div className="checklist-analytics-header">
        <div>
          <span className="dashboard-eyebrow">Checklist veicular</span>
          <h2>Indicadores da inspeção de entrada</h2>
          <p>Consolidação operacional dos itens, avarias, combustível e pneus.</p>
        </div>
        <button type="button" className="checklist-analytics-refresh" onClick={carregar}>
          <RefreshCw size={17} /> Atualizar
        </button>
      </div>

      <div className="checklist-kpi-grid">
        <Kpi icon={<CarFront size={18} />} label="Checklists" value={metricas.total} note={`${metricas.placas} placas únicas`} />
        <Kpi icon={<CarFront size={18} />} label="Clientes atendidos" value={metricas.clientes} note={`${metricas.comObservacoes} com observações`} />
        <Kpi icon={<CheckCircle2 size={18} />} label="Itens aprovados" value={metricas.aprovados} note={`${metricas.taxaAprovacao}% de aprovação`} tone="approved" />
        <Kpi icon={<AlertTriangle size={18} />} label="Atenção" value={metricas.atencao} note="Itens incompletos" tone="warning" />
        <Kpi icon={<ShieldX size={18} />} label="Reprovados" value={metricas.reprovados} note="Não, avaria ou mancha" tone="danger" />
        <Kpi icon={<Wrench size={18} />} label="Avarias" value={metricas.avarias} note={`${metricas.veiculosComAvaria} veículos afetados`} tone="danger" />
        <Kpi icon={<Gauge size={18} />} label="Pneus informados" value={metricas.pneusPreenchidos} note="Registros com marca ou estado" />
      </div>

      <div className="checklist-analysis-grid">
        <article className="checklist-analysis-card">
          <h3>Nível de combustível</h3>
          <div className="checklist-progress-list">
            {Object.entries(metricas.combustivel).length ? Object.entries(metricas.combustivel).map(([nivel, quantidade]) => (
              <div className="checklist-progress-row" key={nivel}>
                <div><span>{nivel === 'R' ? 'Reserva' : nivel}</span><strong>{quantidade}</strong></div>
                <span className="checklist-progress-track">
                  <span style={{ width: `${(quantidade / Math.max(metricas.total, 1)) * 100}%` }} />
                </span>
              </div>
            )) : <p className="checklist-empty-note">Sem dados de combustível.</p>}
          </div>
        </article>

        <article className="checklist-analysis-card">
          <h3>Itens com mais ocorrências</h3>
          <div className="checklist-problem-list">
            {metricas.topProblemas.length ? metricas.topProblemas.map(([item, quantidade], index) => (
              <div className="checklist-problem-row" key={item}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <p>{item}</p>
                <strong>{quantidade}</strong>
              </div>
            )) : <p className="checklist-empty-note">Nenhuma ocorrência registrada.</p>}
          </div>
        </article>
      </div>

      <div className="checklist-recent">
        <div className="checklist-recent-header">
          <h3>Últimos checklists</h3>
          <span>{registros.length} registros</span>
        </div>
        {registros.length === 0 ? (
          <div className="checklist-empty-note">Nenhum checklist veicular cadastrado.</div>
        ) : registros.slice(0, 12).map(registro => {
          const temAvaria = Object.values(registro.avarias).some(Boolean);
          const reprovados = Object.values(registro.checklist).filter(valor => ['N', 'A', 'M'].includes(valor)).length;
          const atencao = Object.values(registro.checklist).filter(valor => valor === 'I').length;
          const status = reprovados ? 'reprovado' : atencao ? 'atencao' : 'aprovado';
          return (
            <div className="checklist-recent-row" key={`${registro.id || registro.Id}-${registro.placa}`}>
              <strong className="checklist-plate">{registro.placa}</strong>
              <span className="checklist-vehicle-meta">
                <strong>{registro.modelo}</strong>
                <small>{registro.cor} · {registro.ano} · {registro.km} km</small>
              </span>
              <span className="checklist-vehicle-meta">
                <strong>{registro.cliente}</strong>
                <small>{registro.telefone}</small>
              </span>
              <span>{temAvaria ? 'Com avarias' : 'Sem avarias'}</span>
              <span className={`checklist-status checklist-status--${status}`}>
                <StatusIcon status={status} /> {status === 'reprovado' ? 'Reprovado' : status === 'atencao' ? 'Atenção' : 'Aprovado'}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Kpi({ icon, label, value, note, tone = 'neutral' }) {
  return (
    <article className={`checklist-kpi checklist-kpi--${tone}`}>
      <div className="checklist-kpi-heading">{icon}<span>{label}</span></div>
      <strong>{value}</strong>
      <p>{note}</p>
    </article>
  );
}
