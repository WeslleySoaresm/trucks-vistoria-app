import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, RefreshCw, Trash2 } from 'lucide-react';

function Miniatura({ foto, onRemove, onRetry }) {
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

  return (
    <div className="photo-capture-item">
      <div className="photo-capture-preview">
        {imagemInvalida ? (
          <span>Prévia indisponível</span>
        ) : (
          <img src={url} alt="Prévia da evidência" onError={() => setImagemInvalida(true)} />
        )}
        <button
          type="button"
          className="photo-capture-remove"
          onClick={() => onRemove(foto.id)}
          aria-label="Remover foto"
        >
          <Trash2 size={15} />
        </button>
      </div>
      <div className={`photo-capture-status photo-capture-status--${foto.estado}`}>
        {textos[foto.estado] || textos.pendente}
      </div>
      {foto.erro && <div className="photo-capture-error">{foto.erro}</div>}
      {['erro', 'pendente'].includes(foto.estado) && (
        <button type="button" className="photo-capture-retry" onClick={() => onRetry(foto.id)}>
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
  removerFoto,
  reenviarFoto
}) {
  const cameraInputRef = useRef(null);
  const galeriaInputRef = useRef(null);

  const selecionar = ref => {
    if (prepararCaptura() === false) return;
    ref.current?.click();
  };

  const receberArquivos = event => {
    processarArquivos(event.target.files);
    event.target.value = '';
  };

  return (
    <div className="photo-capture">
      <div className="photo-capture-actions">
        <button
          type="button"
          className="photo-capture-button"
          disabled={disabled}
          onClick={() => selecionar(cameraInputRef)}
        >
          <Camera size={18} /> Tirar foto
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
        {fotos.map(foto => (
          <Miniatura
            key={`${foto.id}:${foto.blob.size}`}
            foto={foto}
            onRemove={removerFoto}
            onRetry={reenviarFoto}
          />
        ))}
      </div>
    </div>
  );
}
