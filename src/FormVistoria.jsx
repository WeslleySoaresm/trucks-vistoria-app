import React, { useState, useRef, useEffect, useCallback } from 'react';
import { supabase } from './supabaseClient'; 
import { Search, Plus, CheckCircle2, XCircle, ArrowRight, Wifi, WifiOff, Car, User, Settings, ClipboardList, Loader2 } from 'lucide-react';
import { getCurrentLocation, isDeviceOnline } from './utils/mobileRuntime';
import {
  buscarMetadadosRascunho,
  buscarRascunho,
  excluirMetadadosRascunho,
  excluirRascunho,
  excluirVistoriaPendente,
  listarVistoriasPendentes,
  migrarFilaOfflineLegada,
  salvarMetadadosRascunho,
  salvarRascunho,
  salvarVistoriaPendente
} from './utils/vistoriaDraft';
import { usePhotoCapture } from './hooks/usePhotoCapture';
import PhotoCapturePanel from './components/PhotoCapturePanel';
import AsyncState from './components/AsyncState';
import { SkeletonLines } from './components/Skeleton';
import { progressoFotos } from './utils/fotosGuiadas';

import { API_URL, fetchApiAutenticada, obterCabecalhoAutorizacao } from './utils/api';
const criarId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function FormVistoria({ user }) {
  const [loading, setLoading] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [placa, setPlaca] = useState('');
  const [cliente, setCliente] = useState(''); 
  const [equipe, setEquipe] = useState('');
  const [observacao, setObservacao] = useState('');
  const [tipoServico, setTipoServico] = useState('');
  const [status, setStatus] = useState('inicial'); 
  const [temAvarias, setTemAvarias] = useState('');
  const [validouFotos, setValidouFotos] = useState(false);
  const [rascunhoCarregado, setRascunhoCarregado] = useState(false);
  const chaveRascunho = `usuario:${user?.id || 'anonimo'}`;
  const sincronizandoFilaRef = useRef(false);

  // NOTIFICAÇÃO CENTRALIZADA
  const [notificacao, setNotificacao] = useState({ exibir: false, tipo: '', mensagem: '' });

  // ESTADOS DO DROPDOWN DINÂMICO
  const [clientesLista, setClientesLista] = useState([]); 
  const [carregandoClientes, setCarregandoClientes] = useState(true);
  const [erroClientes, setErroClientes] = useState('');
  const [termoBusca, setTermoBusca] = useState(''); 
  const [mostrarDropdown, setMostrarDropdown] = useState(false); 
  const [modoNovoCliente, setModoNovoCliente] = useState(false); 
  const [inputNovoCliente, setInputNovoCliente] = useState(''); 
  const dropdownRef = useRef(null);

  const tiposServicoDisponiveis = ["No Local", "Novo Lead", "Indicação"];
  const equipesDisponiveis = [" Equipe 01", " Equipe 02", "Equipe 03", "Equipe 04", "Equipe 05"];
  const statusDisponiveis = [
    { label: "Inicial", value: "inicial" },
    { label: "Em processo", value: "em_processo" },
    { label: "Concluído", value: "concluida" }
  ];
  
  const dispararNotificacao = useCallback((tipo, mensagem) => {
    setNotificacao({ exibir: true, tipo, mensagem });
    setTimeout(() => {
      setNotificacao({ exibir: false, tipo: '', mensagem: '' });
    }, 3500);
  }, []);

  const montarRascunho = useCallback(fotos => ({
    placa,
    cliente,
    equipe,
    observacao,
    tipoServico,
    status,
    temAvarias,
    fotos,
    atualizadoEm: new Date().toISOString()
  }), [placa, cliente, equipe, observacao, tipoServico, status, temAvarias]);

  const persistirFotos = useCallback(async fotos => {
    const rascunho = montarRascunho(fotos);
    salvarMetadadosRascunho(chaveRascunho, { ...rascunho, fotos: undefined });
    await salvarRascunho(chaveRascunho, rascunho);
  }, [chaveRascunho, montarRascunho]);

  const captura = usePhotoCapture({
    userId: user?.id,
    persistirFotos,
    notificar: dispararNotificacao
  });
  const fotosCapturadas = captura.fotos;
  const restaurarFotos = captura.restaurarFotos;
  const progresso = progressoFotos(fotosCapturadas, temAvarias);

  useEffect(() => {
    let ativo = true;

    async function restaurarRascunho() {
      try {
        const [rascunhoIndexedDb, metadados] = await Promise.all([
          buscarRascunho(chaveRascunho),
          Promise.resolve(buscarMetadadosRascunho(chaveRascunho))
        ]);
        if (!ativo || (!rascunhoIndexedDb && !metadados)) return;

        const rascunho = metadados?.atualizadoEm > rascunhoIndexedDb?.atualizadoEm
          ? { ...rascunhoIndexedDb, ...metadados }
          : { ...metadados, ...rascunhoIndexedDb };
        const fotos = Array.isArray(rascunhoIndexedDb?.fotos)
          ? rascunhoIndexedDb.fotos.filter(foto => foto?.blob)
          : [];
        setPlaca(rascunho.placa || '');
        setCliente(rascunho.cliente || '');
        setEquipe(rascunho.equipe || '');
        setObservacao(rascunho.observacao || '');
        setTipoServico(rascunho.tipoServico || '');
        setStatus(rascunho.status || 'inicial');
        setTemAvarias(rascunho.temAvarias || '');
        setTermoBusca(rascunho.cliente || '');
        restaurarFotos(fotos);

        if (fotos.length > 0) {
          dispararNotificacao('sucesso', `${fotos.length} foto(s) restaurada(s) do armazenamento do aparelho.`);
        }
      } catch (error) {
        console.error('Erro ao restaurar rascunho local:', error);
        dispararNotificacao('erro', 'Não foi possível restaurar a vistoria salva neste aparelho.');
      } finally {
        if (ativo) setRascunhoCarregado(true);
      }
    }

    restaurarRascunho();
    return () => {
      ativo = false;
    };
  }, [chaveRascunho, restaurarFotos, dispararNotificacao]);

  useEffect(() => {
    if (!rascunhoCarregado) return;

    const temporizador = setTimeout(async () => {
      try {
        const rascunhoVazio = fotosCapturadas.length === 0
          && !placa.trim()
          && !cliente.trim()
          && !equipe
          && !observacao.trim()
          && !temAvarias
          && !tipoServico;

        if (rascunhoVazio) {
          await excluirRascunho(chaveRascunho);
          excluirMetadadosRascunho(chaveRascunho);
          return;
        }

        const rascunho = montarRascunho(fotosCapturadas);
        salvarMetadadosRascunho(chaveRascunho, { ...rascunho, fotos: undefined });
        await salvarRascunho(chaveRascunho, rascunho);
      } catch (error) {
        console.error('Erro ao salvar rascunho local:', error);
        dispararNotificacao('erro', 'A vistoria não foi salva no aparelho. Verifique o espaço de armazenamento.');
      }
    }, 300);

    return () => clearTimeout(temporizador);
  }, [
    rascunhoCarregado,
    chaveRascunho,
    montarRascunho,
    fotosCapturadas,
    placa,
    cliente,
    equipe,
    observacao,
    tipoServico,
    status,
    temAvarias,
    dispararNotificacao
  ]);

  useEffect(() => {
    function escutarCliqueFora(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setMostrarDropdown(false);
      }
    }
    document.addEventListener("mousedown", escutarCliqueFora);
    return () => document.removeEventListener("mousedown", escutarCliqueFora);
  }, []);

  // CARREGAR CLIENTES DA NOVA TABELA FIXA
  const carregarClientesExistentes = useCallback(async () => {
    setCarregandoClientes(true);
    setErroClientes('');
    try {
      const response = await fetch(`${API_URL}/Clientes`);
      if (!response.ok) throw new Error('Não foi possível carregar a lista de clientes.');

      const data = await response.json();
      const clientesFiltrados = data
        .map(c => (c.nome || c.Nome || "").toString().toUpperCase().trim())
        .filter(nome => nome !== "" && nome !== "NÃO INFORMADO");

      setClientesLista(clientesFiltrados);
    } catch (err) {
      console.error("Erro ao carregar lista de clientes fixos:", err);
      setErroClientes(err.message || 'Falha ao carregar clientes.');
    } finally {
      setCarregandoClientes(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(carregarClientesExistentes, 0);
    return () => window.clearTimeout(timer);
  }, [carregarClientesExistentes]);

  // LÓGICA DE ENGENHARIA DE DADOS: AGENTE DE SINCRONIZAÇÃO AUTOMÁTICA (OFFLINE -> ONLINE)
  useEffect(() => {
    const atualizarConexao = async () => {
      setOnline(await isDeviceOnline());
    };

    const processarFilaOffline = async () => {
      if (sincronizandoFilaRef.current || !(await isDeviceOnline())) return;
      sincronizandoFilaRef.current = true;
      setOnline(true);

      try {
        await migrarFilaOfflineLegada(chaveRascunho);
        const fila = (await listarVistoriasPendentes())
          .filter(vistoria => vistoria.usuario === chaveRascunho);
        if (fila.length === 0) return;

        dispararNotificacao('sucesso', `Sinal recuperado! Sincronizando ${fila.length} vistoria(s) pendente(s)...`);

        let enviadas = 0;
        let falhas = 0;
        for (const vistoria of fila) {
          try {
            const paths = [];
            for (const foto of vistoria.fotos) {
              if (foto.storagePath) {
                paths.push(foto.storagePath);
                continue;
              }

              await obterCabecalhoAutorizacao(user?.id);
              const fileName = `rascunhos/${user.id}/${foto.id}.jpg`;
              const { data, error } = await supabase.storage
                .from('vistorias')
                .upload(fileName, foto.blob, { contentType: 'image/jpeg', upsert: true });
              if (error) throw error;

              foto.storagePath = data.path;
              await salvarVistoriaPendente(vistoria.id, vistoria);
              paths.push(data.path);
            }

            const response = await fetchApiAutenticada('/Vistoria', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ...vistoria.payload, Evidencias: paths })
            }, user?.id);

            if (!response.ok) throw new Error(await response.text() || 'API recusou a sincronização temporariamente.');

            await excluirVistoriaPendente(vistoria.id);
            enviadas += 1;
          } catch (error) {
            falhas += 1;
            console.error('[Sync] Erro ao sincronizar vistoria pendente:', error);
          }
        }

        if (enviadas > 0) {
          dispararNotificacao('sucesso', `${enviadas} vistoria(s) sincronizada(s) com sucesso.`);
        }
        if (falhas > 0) {
          dispararNotificacao('erro', `${falhas} vistoria(s) continuam pendentes. Verifique a sessão e as permissões.`);
        }
      } catch (error) {
        console.error('[Sync] Falha ao acessar a fila offline:', error);
        dispararNotificacao('erro', 'Não foi possível sincronizar as vistorias pendentes.');
      } finally {
        sincronizandoFilaRef.current = false;
      }
    };

    // Fica escutando as mudanças de rede do celular do funcionário em tempo real
    window.addEventListener('online', processarFilaOffline);
    window.addEventListener('offline', atualizarConexao);
    atualizarConexao();
    processarFilaOffline();
    return () => {
      window.removeEventListener('online', processarFilaOffline);
      window.removeEventListener('offline', atualizarConexao);
    };
  }, [chaveRascunho, dispararNotificacao, user?.id]);

  const clientesFiltrados = clientesLista.filter(cli =>
    cli.toLowerCase().includes(termoBusca.toLowerCase())
  );

  const selecionarClienteExistente = (nomeCliente) => {
    const nomeMaiusculo = nomeCliente.toUpperCase();
    setCliente(nomeMaiusculo);
    setTermoBusca(nomeMaiusculo); 
    setModoNovoCliente(false);
    setMostrarDropdown(false);
  };

  const activarModoNovoCliente = () => {
    setModoNovoCliente(true);
    setCliente('');
    setInputNovoCliente('');
    setMostrarDropdown(false);
  };

  const confirmarEInserirClienteNaLista = async () => {
    const nomeFormatado = inputNovoCliente.trim().toUpperCase();
    if (!nomeFormatado) {
      dispararNotificacao('erro', 'Por favor, digite um nome válido para o cliente.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/Clientes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ Nome: nomeFormatado })
      });

      if (!response.ok) {
        const txtErro = await response.text();
        throw new Error(txtErro || "Erro ao registrar cliente no banco.");
      }

      if (!clientesLista.includes(nomeFormatado)) {
        setClientesLista(prev => [...prev, nomeFormatado].sort());
      }

      setCliente(nomeFormatado);
      setTermoBusca(nomeFormatado);
      setModoNovoCliente(false);
      setInputNovoCliente('');
      dispararNotificacao('sucesso', 'Cliente fixado no banco de dados com sucesso!');
    } catch (err) {
      console.error(err);
      dispararNotificacao('erro', `Não foi possível fixar o cliente: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const prepararCaptura = () => {
    const rascunho = montarRascunho(fotosCapturadas);
    try {
      salvarMetadadosRascunho(chaveRascunho, { ...rascunho, fotos: undefined });
    } catch (error) {
      console.error('Não foi possível preparar o rascunho da câmera:', error);
      dispararNotificacao('erro', 'Não foi possível proteger o formulário antes de abrir a câmera.');
      return false;
    }

    salvarRascunho(chaveRascunho, rascunho).catch(error => {
      console.error('Erro ao salvar rascunho antes da câmera:', error);
    });
    localStorage.setItem('checkfrota:aba-atual', 'nova');
    return true;
  };

  const finalizarVistoria = async () => {
    const nomeClienteFinal = cliente.trim().toUpperCase();

    if (!rascunhoCarregado) return;
    if (!user?.id) {
      dispararNotificacao('erro', 'Entre novamente antes de registrar a vistoria.');
      return;
    }

    const faltasFotos = progresso.emFalta.map(angulo => angulo.nome.toLowerCase());
    if (!temAvarias || faltasFotos.length) {
      setValidouFotos(true);
      document.getElementById('fotografias-vistoria')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setValidouFotos(false);

    if (!placa.trim() || !equipe || !tipoServico || !nomeClienteFinal || nomeClienteFinal === "NÃO INFORMADO") {
      dispararNotificacao('erro', 'Preencha todos os campos obrigatórios.');
      return;
    }

    if (fotosCapturadas.some(foto => ['otimizando', 'enviando', 'erro'].includes(foto.estado))) {
      dispararNotificacao('erro', 'Aguarde as fotos terminarem de enviar ou reenvie as que estão com erro.');
      return;
    }

    setLoading(true);

    // Captura GPS resiliente
    let localizacao = "Não autorizada";
    try {
      localizacao = await getCurrentLocation();
    } catch (e) { console.warn("GPS indisponível.", e); }

    const placaFormatada = placa.trim().toUpperCase();
    const payloadGeral = {
      Placa: String(placaFormatada).trim(),
      Cliente: nomeClienteFinal, 
      ClienteNome: nomeClienteFinal,
      clienteNome: nomeClienteFinal,
      UsuarioId: user.id,
      Equipe: String(equipe).trim(),
      TipoServico: String(tipoServico).trim(),
      Observacao: String(observacao || '').trim(),
      Localizacao: String(localizacao).trim(),
      Status: String(status).trim()
    };

    // INTERCEPTADOR OFFLINE SE O SMARTPHONE FICAR SEM INTERNET
    if (!(await isDeviceOnline())) {
      try {
        const id = criarId();
        const vistoriaOffline = {
          id,
          usuario: chaveRascunho,
          payload: payloadGeral,
          fotos: fotosCapturadas
        };

        await salvarVistoriaPendente(id, vistoriaOffline);

        dispararNotificacao('sucesso', 'Modo Sem Sinal: vistoria guardada localmente no celular.');

        setPlaca(''); setCliente(''); setObservacao(''); setEquipe(''); setTipoServico(''); setStatus('inicial'); setTemAvarias('');
        await captura.limparFotos();
        setTermoBusca(''); setInputNovoCliente(''); setModoNovoCliente(false);
        await excluirRascunho(chaveRascunho);
        excluirMetadadosRascunho(chaveRascunho);
      } catch {
        dispararNotificacao('erro', 'Erro de persistência local ao salvar offline.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // FLUXO TRADICIONAL ONLINE (MANTIDO COMPLETO)
    try {
      const fotosEnviadas = await captura.enviarPendentes();
      const fotoSemUpload = fotosEnviadas.find(foto => !foto.storagePath);
      if (fotoSemUpload) {
        throw new Error(fotoSemUpload.erro || 'Uma ou mais fotos ainda não foram enviadas.');
      }

      const payloadFinal = {
        ...payloadGeral,
        Evidencias: fotosEnviadas.map(foto => foto.storagePath)
      };

      const response = await fetchApiAutenticada('/Vistoria', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloadFinal)
      }, user?.id);

      if (!response.ok) {
        const erroMsg = await response.text();
        throw new Error(erroMsg || "Erro ao salvar na API .NET");
      }

      dispararNotificacao('sucesso', 'Inspeção finalizada com sucesso!');

      if (!clientesLista.includes(nomeClienteFinal)) {
        setClientesLista(prev => [...prev, nomeClienteFinal].sort());
      }

      setPlaca(''); setCliente(''); setObservacao(''); setEquipe(''); setTipoServico(''); setStatus('inicial'); setTemAvarias('');
      await captura.limparFotos();
      setTermoBusca(''); setInputNovoCliente(''); setModoNovoCliente(false);
      await excluirRascunho(chaveRascunho);
      excluirMetadadosRascunho(chaveRascunho);

    } catch (err) {
      console.error("Erro fatal:", err);
      dispararNotificacao('erro', `Falha no envio: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div translate="no" className="notranslate inspection-form inspection-page operational-page" style={styles.container}>
      
      {/* TOAST DE NOTIFICAÇÃO CENTRALIZADO */}
      {notificacao.exibir && (
        <div style={styles.toastContainerCentral} className="inspection-toast" role="status" aria-live="polite">
          <div style={{
            ...styles.toastBox,
            backgroundColor: notificacao.tipo === 'sucesso' ? 'var(--success)' : 'var(--danger)'
          }} className="inspection-toast-box">
            {notificacao.tipo === 'sucesso' ? (
              <CheckCircle2 size={24} color="#fff" style={{ flexShrink: 0 }} />
            ) : (
              <XCircle size={24} color="#fff" style={{ flexShrink: 0 }} />
            )}
            <span style={styles.toastText}>{notificacao.mensagem}</span>
          </div>
        </div>
      )}

      <div style={styles.formHeader} className="inspection-hero">
        <div className="inspection-hero-copy">
          <span className="inspection-eyebrow">Nova operação</span>
          <h2 style={styles.headerTitle}>Nova vistoria</h2>
          <p>Preencha os dados, adicione evidências e finalize com segurança.</p>
          {placa && <span className="vehicle-plate-display">{placa}</span>}
          <span
            className={`inspection-connection inspection-connection--${online ? 'online' : 'offline'}`}
            role="status"
          >
            {online ? <Wifi size={15} /> : <WifiOff size={15} />}
            {online ? 'Conectado e sincronizando' : 'Sem internet — salvamento local disponível'}
          </span>
        </div>
        <div className="inspection-progress" aria-label="Progresso da vistoria">
          <strong>{progresso.concluidas}/{progresso.total}</strong>
          <span>fotos obrigatórias</span>
        </div>
      </div>
      
      <div style={styles.scrollContent} className="inspection-scroll-content">
        {!rascunhoCarregado && (
          <div className="inspection-restore-state" role="status" aria-live="polite">
            <Loader2 size={18} className="animate-spin" />
            Restaurando dados salvos neste aparelho...
          </div>
        )}

        {/* SEÇÃO 1: DETALHES DO VEÍCULO */}
        <section className="inspection-section" style={styles.section}>
          <div style={styles.sectionHeader} className="inspection-section-heading">
            <Car size={16} color="#63b3ed" />
            <span style={styles.sectionTitle}>Detalhes do Veículo</span>
          </div>
          <div style={styles.inputWrapper} className="inspection-field">
            <label htmlFor="vistoria-placa">Placa do veículo</label>
            <input 
              id="vistoria-placa"
              className="vehicle-plate-input"
              type="text" 
              placeholder="ABC1D23"
              value={placa} 
              onChange={(e) => setPlaca(e.target.value.toUpperCase())} 
              style={styles.input} 
              autoComplete="off"
              spellCheck="false"
            />
          </div>
        </section>

        {/* SEÇÃO 2: INFORMAÇÕES DO CLIENTE */}
        <section className="inspection-section" style={styles.section}>
          <div style={styles.sectionHeader} className="inspection-section-heading">
            <User size={16} color="#63b3ed" />
            <span style={styles.sectionTitle}>Informações do Cliente</span>
          </div>
          
          <div ref={dropdownRef} style={{ position: 'relative', width: '100%' }}>
            <label htmlFor="vistoria-cliente" style={{ display: 'block', marginBottom: '7px' }}>Cliente</label>
            <div className="inspection-client-actions" style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <input 
                id="vistoria-cliente"
                type="text" 
                placeholder={modoNovoCliente ? "CADASTRANDO NOVO..." : "Buscar ou Selecionar Cliente"} 
                value={modoNovoCliente ? "" : termoBusca} 
                disabled={modoNovoCliente}
                onFocus={() => setMostrarDropdown(true)}
                onChange={(e) => {
                  setTermoBusca(e.target.value.toUpperCase());
                  setMostrarDropdown(true);
                }} 
                style={{ ...styles.input, paddingLeft: '45px' }} 
              />
              <Search size={18} style={styles.fieldIcon} />
            </div>

            {mostrarDropdown && (
              <div style={styles.dropdownContainer} className="inspection-client-dropdown">
                <button type="button" onClick={activarModoNovoCliente} style={styles.dropdownOptionNew} className="inspection-client-new">
                  <Plus size={16} /> ADICIONAR NOVO CLIENTE...
                </button>
                <div style={{ height: '1px', background: 'rgba(255,255,255,0.05)', margin: '4px 0' }} />
                {carregandoClientes ? (
                  <div style={{ padding: '12px' }} role="status" aria-label="Carregando clientes">
                    <SkeletonLines lines={4} />
                  </div>
                ) : erroClientes ? (
                  <AsyncState
                    compact
                    type="error"
                    title="Clientes indisponíveis"
                    message={erroClientes}
                    onRetry={carregarClientesExistentes}
                  />
                ) : clientesFiltrados.length > 0 ? (
                  clientesFiltrados.map((cli, idx) => (
                    <button type="button" key={idx} onClick={() => selecionarClienteExistente(cli)} style={styles.dropdownOption} className="inspection-client-option">
                      {cli}
                    </button>
                  ))
                ) : (
                  <AsyncState
                    compact
                    title={clientesLista.length ? 'Nenhum cliente encontrado' : 'Nenhum cliente cadastrado'}
                    message={clientesLista.length
                      ? 'Tente outro termo ou adicione um novo cliente.'
                      : 'Use a opção acima para cadastrar o primeiro cliente.'}
                  />
                )}
              </div>
            )}
          </div>

          {modoNovoCliente && (
            <div style={styles.newClientBox} className="inspection-new-client">
              <div style={{ display: 'flex', gap: '8px' }}>
                <input 
                  type="text" 
                  placeholder="NOME DO NOVO CLIENTE" 
                  value={inputNovoCliente} 
                  onChange={(e) => setInputNovoCliente(e.target.value.toUpperCase())} 
                  style={styles.inputSmall} 
                />
                <button type="button" onClick={confirmarEInserirClienteNaLista} disabled={loading} style={styles.btnConfirmarCliente} className="inspection-new-client-button" aria-label="Adicionar cliente">
                  <ArrowRight size={20} color="#fff" />
                </button>
              </div>
              <button type="button" onClick={() => { setModoNovoCliente(false); setTermoBusca(''); setCliente(''); }} style={styles.cancelarNovoBtn}>
                Cancelar e voltar para a busca
              </button>
            </div>
          )}
        </section>
        
        {/* SEÇÃO 3: SERVIÇO E EQUIPE */}
        <section className="inspection-section" style={styles.section}>
          <div style={styles.sectionHeader} className="inspection-section-heading">
            <Settings size={16} color="#63b3ed" />
            <span style={styles.sectionTitle}>Serviço e Equipe</span>
          </div>
          <div style={styles.inputGroupVertical} className="inspection-input-grid">
            <div className="inspection-field">
              <label htmlFor="vistoria-equipe">Equipe</label>
              <select id="vistoria-equipe" value={equipe} onChange={(e) => setEquipe(e.target.value)} style={styles.select}>
                <option value="" disabled>Selecione a equipe</option>
                {equipesDisponiveis.map(eq => <option key={eq} value={eq}>{eq}</option>)}
              </select>
            </div>

            <div className="inspection-field">
              <label htmlFor="vistoria-servico">Tipo de serviço</label>
              <select id="vistoria-servico" value={tipoServico} onChange={(e) => setTipoServico(e.target.value)} style={styles.select}>
                <option value="" disabled>Selecione o serviço</option>
                {tiposServicoDisponiveis.map(tipo => <option key={tipo} value={tipo}>{tipo}</option>)}
              </select>
            </div>

            <div className="inspection-field">
              <label htmlFor="vistoria-status">Status</label>
              <select id="vistoria-status" value={status} onChange={(e) => setStatus(e.target.value)} style={styles.select}>
                {statusDisponiveis.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
          </div>
        </section>

        {/* SEÇÃO 4: OBSERVAÇÕES E FOTOS */}
        <section id="fotografias-vistoria" className="inspection-section" style={styles.section}>
          <div style={styles.sectionHeader} className="inspection-section-heading">
            <ClipboardList size={16} color="#63b3ed" />
            <span style={styles.sectionTitle}>Evidências</span>
          </div>
          <div className="inspection-field">
            <label htmlFor="vistoria-observacao">Observações adicionais</label>
            <textarea id="vistoria-observacao" placeholder="Registre informações relevantes da inspeção" value={observacao} onChange={(e) => setObservacao(e.target.value)} style={styles.textarea} />
          </div>

          <PhotoCapturePanel
            fotos={fotosCapturadas}
            disabled={loading}
            prepararCaptura={prepararCaptura}
            processarArquivos={captura.processarArquivos}
            classificarFoto={captura.classificarFoto}
            removerFoto={captura.removerFoto}
            reenviarFoto={captura.enviarFoto}
            temAvarias={temAvarias}
            setTemAvarias={setTemAvarias}
            progresso={progresso}
            erro={validouFotos ? [
              !temAvarias && 'Indique se existem avarias.',
              progresso.emFalta.length > 0 && `Faltam fotografias: ${progresso.emFalta.map(angulo => angulo.nome.toLowerCase()).join(', ')}.`
            ].filter(Boolean).join(' ') : ''}
          />
        </section>

        {/* BOTÃO DE SUBMISSÃO INTEGRADO */}
        <div style={styles.footerButtonArea} className="inspection-submit">
          <button type="button" onClick={finalizarVistoria} disabled={loading || !rascunhoCarregado} style={loading ? styles.btnDisabled : styles.btnSend}>
            {loading ? "ENVIANDO DADOS..." : (
              !online ? (
                <><WifiOff size={20} /> GUARDAR OFFLINE ({progresso.concluidas}/{progresso.total})</>
              ) : (
                <><CheckCircle2 size={20} /> FINALIZAR VISTORIA ({progresso.concluidas}/{progresso.total})</>
              )
            )}
          </button>
        </div>

      </div>
    </div>
  );
}

const styles = {
  container: { width: '100%', maxWidth: '560px', margin: '0 auto', background: 'var(--surface)', display: 'flex', flexDirection: 'column', color: 'var(--text)', fontFamily: 'sans-serif', borderRadius: '28px', border: '1px solid var(--border)', overflow: 'hidden', boxSizing: 'border-box', boxShadow: 'var(--shadow-lg)' },
  formHeader: { padding: '24px', textAlign: 'center', borderBottom: '1px solid var(--border)', background: 'linear-gradient(150deg, var(--accent-soft), var(--surface))', display: 'flex', flexDirection: 'column', alignItems: 'center' },
  logoImg: { width: '120px', marginBottom: '10px', height: 'auto', objectFit: 'contain' },
  headerTitle: { fontSize: '24px', fontWeight: '800', margin: 0, color: 'var(--text)' },
  scrollContent: { padding: '20px' },
  section: { marginBottom: '18px', padding: '18px', borderRadius: '20px', background: 'var(--surface-soft)', border: '1px solid var(--border)' },
  sectionHeader: { display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' },
  sectionTitle: { fontSize: '12px', fontWeight: '800', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.8px' },
  inputWrapper: { position: 'relative', width: '100%' },
  fieldIcon: { position: 'absolute', left: '15px', top: '50%', transform: 'translateY(-50%)', color: '#64748b', zIndex: 10 },
  input: { width: '100%', padding: '14px', borderRadius: '14px', background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: '16px', outline: 'none', boxSizing: 'border-box' },
  inputSmall: { width: '100%', padding: '12px', borderRadius: '12px', background: 'var(--input-bg)', border: '1px solid #3182ce', color: '#fff', fontSize: '15px', boxSizing: 'border-box', outline: 'none', flex: 1 },
  inputGroupVertical: { display: 'flex', flexDirection: 'column', gap: '10px' },
  select: { width: '100%', padding: '14px', borderRadius: '14px', background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: '15px', boxSizing: 'border-box', outline: 'none' },
  textarea: { width: '100%', height: '80px', padding: '14px', borderRadius: '14px', background: 'var(--input-bg)', border: '1px solid var(--border)', color: 'var(--text)', resize: 'none', boxSizing: 'border-box', outline: 'none', fontSize: '14px' },
  uploadArea: { marginTop: '10px' },
  buttonAdd: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', background: 'rgba(59, 130, 246, 0.1)', color: '#60a5fa', padding: '14px', borderRadius: '12px', border: '1px dashed #3b82f6', fontWeight: '700', cursor: 'pointer', fontSize: '14px' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginTop: '15px' },
  thumbWrap: { position: 'relative', paddingTop: '100%' },
  img: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover', borderRadius: '8px' },
  btnDel: { position: 'absolute', top: '2px', right: '2px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: '50%', width: '20px', height: '20px', fontSize: '12px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  footerButtonArea: { marginTop: '15px', marginBottom: '10px' },
  btnSend: { width: '100%', padding: '16px', background: '#10b981', color: '#fff', border: 'none', borderRadius: '12px', fontWeight: '800', fontSize: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', cursor: 'pointer', boxShadow: '0 10px 20px rgba(16, 185, 129, 0.2)' },
  btnDisabled: { width: '100%', padding: '16px', background: '#334155', color: '#64748b', border: 'none', borderRadius: '12px', fontWeight: '800', fontSize: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'not-allowed' },
  dropdownContainer: { position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--surface)', border: '1px solid #334155', borderRadius: '12px', marginTop: '5px', maxHeight: '180px', overflowY: 'auto', zIndex: 100, padding: '5px' },
  dropdownOption: { padding: '12px', color: '#e2e8f0', cursor: 'pointer', borderRadius: '8px', fontSize: '15px', borderBottom: '1px solid rgba(255,255,255,0.02)' },
  dropdownOptionNew: { display: 'flex', alignItems: 'center', gap: '8px', padding: '12px', color: '#60a5fa', fontWeight: '700', cursor: 'pointer', borderRadius: '8px', fontSize: '15px' },
  dropdownNoResults: { padding: '12px', color: '#64748b', fontSize: '14px', textAlign: 'center' },
  newClientBox: { marginTop: '10px', padding: '12px', borderRadius: '12px', background: 'rgba(59, 130, 246, 0.05)', border: '1px solid rgba(59, 130, 246, 0.2)', display: 'flex', flexDirection: 'column', gap: '8px' },
  btnConfirmarCliente: { background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '12px', padding: '0 15px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  cancelarNovoBtn: { fontSize: '12px', color: '#ef4444', cursor: 'pointer', textDecoration: 'underline', alignSelf: 'flex-end', marginTop: '4px' },
  toastContainerCentral: { position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 9999 },
  toastBox: { padding: '15px 25px', borderRadius: '50px', display: 'flex', alignItems: 'center', gap: '10px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' },
  toastText: { color: '#fff', fontWeight: '700', fontSize: '14px' }
};