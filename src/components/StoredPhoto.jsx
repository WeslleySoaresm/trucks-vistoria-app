import { useEffect, useState } from 'react';
import { obterUrlFotoAssinada } from '../utils/storagePhotos';

export default function StoredPhoto({ path, alt, style, className = '' }) {
  const [url, setUrl] = useState('');
  const [erro, setErro] = useState(false);

  useEffect(() => {
    let ativo = true;

    obterUrlFotoAssinada(path)
      .then(assinada => {
        if (ativo) setUrl(assinada);
      })
      .catch(error => {
        console.error('Não foi possível abrir a foto protegida:', error);
        if (ativo) setErro(true);
      });

    return () => {
      ativo = false;
    };
  }, [path]);

  return (
    <div className={`stored-photo ${className}`} style={style}>
      {erro ? (
        <span className="stored-photo-status">Não foi possível carregar a foto.</span>
      ) : url ? (
        <img src={url} alt={alt} onError={() => setErro(true)} />
      ) : (
        <span className="stored-photo-status">Carregando foto...</span>
      )}
    </div>
  );
}
