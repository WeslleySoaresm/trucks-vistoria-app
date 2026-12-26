import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Camera, CheckCircle2, Clock3, ImagePlus, Loader2, RefreshCw, Trash2 } from 'lucide-react';
import { ANGULOS_FOTO, FOTO_AVARIA, FOTO_EXTRA } from '../utils/fotosGuiadas';

const TIPOS_FOTO = [...ANGULOS_FOTO, FOTO_AVARIA, FOTO_EXTRA];

function Miniatura({ foto, onRemove, onRetry, onClassify, disabled }) {
  const [url] = useState(() => URL.createObjectURL(foto.blob));
  const [imagemInvalida, setImagemInvalida] = useState(false);

  useEffect(() => {
    return () => URL.revokeObjectURL(url);
  }, [url]);

  const textos = {
    otimizando: 'Otimizando...',
    enviando: 'Enviando...',
    pendente: 'Pendente',
    erro: 'Erro no envio',
    enviado: 'Enviada'
  };

  const icones = {
    otimizando: Loader2,
    enviando: Loader2,
    pendente: Clock3,
    erro: AlertCircle,
    enviado: CheckCircle2
  };
  const IconeStatus = icones[foto.estado] || Clock3;

  return (
    <div className="photo-capture-item">
      <div className="photo-capture-preview">
        {imagemInvalida ? (
          <span>Prévia indisponível</span>
        ) : (
          <img src={url} alt={`Fotografia: ${TIPOS_FOTO.find(tipo => tipo.id === foto.categoria)?.nome || 'por classificar'}`} onError={() => setImagemInvalida(true)} />
        )}
        <button
          type="button"
          className="photo-capture-remove"
          onClick={() => onRemove(foto.id)}
          disabled={disabled}
          aria-label="Remover fotografia"
        >
          <Trash2 size={15} />
        </button>
      </div>
      <label className="photo-capture-category">
        Ângulo
        <select
          value={foto.categoria || ''}
          disabled={disabled}
          onChange={event => onClassify(foto.id, event.target.value)}
        >
          <option value="">Por classificar</option>
          {TIPOS_FOTO.map(tipo => <option key={tipo.id} value={tipo.id}>{tipo.nome}</option>)}
        </select>
      </label>
      <div className={`photo-capture-status photo-capture-status--${foto.estado}`}>
        <IconeStatus size={13} className={['otimizando', 'enviando'].includes(foto.estado) ? 'animate-spin' : ''} />
        {textos[foto.estado] || textos.pendente}
      </div>
      {foto.erro && <div className="photo-capture-error">{foto.erro}</div>}
      {['erro', 'pendente'].includes(foto.estado) && (
        <button type="button" className="photo-capture-retry" disabled={disabled} onClick={() => onRetry(foto.id)}>
          <RefreshCw size={13} /> Reenviar
        </button>
      )}
    </div>
  );
}

export default function PhotoCapturePanel({
  fotos,
  disabled,
  prepararCaptura,
  processarArquivos,
  classificarFoto,
  removerFoto,
  reenviarFoto,
  temAvarias,
  setTemAvarias,
  progresso,
  erro
}) {
  const cameraInputRef = useRef(null);
  const galeriaInputRef = useRef(null);
  const [categoriaEscolhida, setCategoriaEscolhida] = useState('');
  const categoria = categoriaEscolhida || progresso.proxima?.id || FOTO_EXTRA.id;

  const selecionar = ref => {
    if (prepararCaptura() === false) return;
    ref.current?.click();
  };

  const receberArquivos = event => {
    processarArquivos(event.target.files, categoria);
    setCategoriaEscolhida('');
    event.target.value = '';
  };

  return (
    <div className="photo-capture">
      <fieldset className="photo-damage-choice" disabled={disabled}>
        <legend>Existem avarias no veículo?</legend>
        <label>
          <input type="radio" name="tem-avarias" value="sim" checked={temAvarias === 'sim'} onChange={() => setTemAvarias('sim')} />
          Sim
        </label>
        <label>
          <input type="radio" name="tem-avarias" value="nao" checked={temAvarias === 'nao'} onChange={() => setTemAvarias('nao')} />
          Não
        </label>
      </fieldset>

      <div className="photo-guide" aria-live="polite">
        <strong>{progresso.concluidas}/{progresso.total} fotografias obrigatórias</strong>
        <span>{progresso.proxima ? `Próxima fotografia: ${progresso.proxima.nome}` : 'Fotografias obrigatórias completas.'}</span>
        <span>{fotos.length}/10 fotografias no total</span>
      </div>
      {erro && <p className="photo-guide-error" role="alert">{erro}</p>}

      <label className="photo-guide-select">
        Ângulo da fotografia a adicionar
        <select value={categoria} disabled={disabled} onChange={event => setCategoriaEscolhida(event.target.value)}>
          {TIPOS_FOTO.map(tipo => <option key={tipo.id} value={tipo.id}>{tipo.nome}</option>)}
        </select>
      </label>
      <div className="photo-capture-actions">
        <button
          type="button"
          className="photo-capture-button"
          disabled={disabled}
          onClick={() => selecionar(cameraInputRef)}
        >
          <Camera size={18} /> Tirar fotografia
        </button>
        <button
          type="button"
          className="photo-capture-button photo-capture-button--secondary"
          disabled={disabled}
          onClick={() => selecionar(galeriaInputRef)}
        >
          <ImagePlus size={18} /> Escolher da galeria
        </button>
      </div>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={receberArquivos}
        hidden
      />
      <input
        ref={galeriaInputRef}
        type="file"
        accept="image/*"
        onChange={receberArquivos}
        hidden
      />

      <div className="photo-capture-grid">
        {fotos.length === 0 && (
          <div className="inspection-empty-evidence">
            Ainda não existem fotografias. Tire uma fotografia ou escolha uma imagem da galeria.
          </div>
        )}
        {fotos.map(foto => (
          <Miniatura
            key={`${foto.id}:${foto.blob.size}`}
            foto={foto}
            onRemove={removerFoto}
            onRetry={reenviarFoto}
            onClassify={classificarFoto}
            disabled={disabled}
          />
        ))}
      </div>
    </div>
  );
}
