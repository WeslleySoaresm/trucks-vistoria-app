import { useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, Clock3, Search, ShieldCheck, Truck } from 'lucide-react';

const VISTORIAS_FICTICIAS = [
  { id: 1, data: '27/12/2026', placa: 'ABC-1D23', cliente: 'Cliente Horizonte', equipe: 'Equipe 01', status: 'Concluída' },
  { id: 2, data: '26/12/2026', placa: 'LMN-4Q78', cliente: 'Distribuidora Norte', equipe: 'Equipe 02', status: 'Em processo' },
  { id: 3, data: '25/12/2026', placa: 'PQR-9Z10', cliente: 'Transportes Atlas', equipe: 'Equipe 01', status: 'Inicial' },
  { id: 4, data: '24/12/2026', placa: 'JKL-5T62', cliente: 'Cliente Horizonte', equipe: 'Equipe 03', status: 'Concluída' },
  { id: 5, data: '23/12/2026', placa: 'UVW-8K34', cliente: 'Operações Central', equipe: 'Equipe 02', status: 'Em processo' }
];

export default function DemoPage() {
  const [busca, setBusca] = useState('');
  const [status, setStatus] = useState('Todos');
  const filtradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return VISTORIAS_FICTICIAS.filter(vistoria => {
      const correspondeBusca = !termo
        || vistoria.placa.toLowerCase().includes(termo)
        || vistoria.cliente.toLowerCase().includes(termo);
      const correspondeStatus = status === 'Todos' || vistoria.status === status;
      return correspondeBusca && correspondeStatus;
    });
  }, [busca, status]);

  return (
    <main className="demo-page">
      <header className="demo-header">
        <a href="/" className="demo-brand">Check<span>Frota</span></a>
        <div className="demo-header-actions">
          <span><ShieldCheck size={17} /> Dados fictícios — sem acesso ao banco</span>
          <a href="/login">Entrar no sistema</a>
        </div>
      </header>

      <section className="demo-content">
        <div className="demo-heading">
          <div>
            <span className="demo-eyebrow">Demonstração interativa</span>
            <h1>Painel de vistorias</h1>
            <p>Explore uma visão local do produto. Buscas e filtros usam somente os dados desta página.</p>
          </div>
          <span className="demo-local-badge"><CheckCircle2 size={18} /> Ambiente isolado</span>
        </div>

        <div className="demo-kpis">
          <article>
            <span><Truck size={19} /> Vistorias</span>
            <strong>5</strong>
            <small>dados fictícios</small>
          </article>
          <article>
            <span><CheckCircle2 size={19} /> Concluídas</span>
            <strong>2</strong>
            <small>40% do total</small>
          </article>
          <article>
            <span><Clock3 size={19} /> Em processo</span>
            <strong>2</strong>
            <small>acompanhamento ativo</small>
          </article>
          <article>
            <span><BarChart3 size={19} /> Equipes</span>
            <strong>3</strong>
            <small>operação demonstrativa</small>
          </article>
        </div>

        <section className="demo-records">
          <div className="demo-records-heading">
            <div>
              <h2>Registros recentes</h2>
              <p>{filtradas.length} resultado(s) local(is)</p>
            </div>
            <div className="demo-filters">
              <label>
                <Search size={17} />
                <input
                  type="search"
                  placeholder="Buscar placa ou cliente"
                  value={busca}
                  onChange={evento => setBusca(evento.target.value)}
                />
              </label>
              <select value={status} onChange={evento => setStatus(evento.target.value)} aria-label="Filtrar por status">
                <option>Todos</option>
                <option>Inicial</option>
                <option>Em processo</option>
                <option>Concluída</option>
              </select>
            </div>
          </div>

          <div className="demo-table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Placa</th>
                  <th>Cliente</th>
                  <th>Equipe</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.length ? filtradas.map(vistoria => (
                  <tr key={vistoria.id}>
                    <td>{vistoria.data}</td>
                    <td><strong>{vistoria.placa}</strong></td>
                    <td>{vistoria.cliente}</td>
                    <td>{vistoria.equipe}</td>
                    <td>
                      <span className={`demo-status demo-status--${vistoria.status.toLowerCase().replaceAll(' ', '-')}`}>
                        {vistoria.status}
                      </span>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan="5">
                      <div className="demo-empty">
                        <Search size={24} />
                        <strong>Nenhum registro fictício encontrado</strong>
                        <span>Altere a busca ou o filtro.</span>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="demo-notice">
          <div>
            <h2>Esta demo é apenas uma visualização local</h2>
            <p>Não há login, upload, exclusão, exportação ou chamada à API. Para usar dados reais, entre no sistema com uma conta autorizada.</p>
          </div>
          <a href="/login">Acessar sistema real</a>
        </section>
      </section>
    </main>
  );
}

