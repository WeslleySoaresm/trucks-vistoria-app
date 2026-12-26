import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../supabaseClient';
import { otimizarImagem } from '../utils/compressor';
import { isDeviceOnline } from '../utils/mobileRuntime';

const MAX_PHOTOS = 10;
const STORAGE_BUCKET = 'vistorias';

function criarIdFoto() {
  return globalThis.crypto?.randomUUID?.()
    || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function substituirFoto(fotos, id, alteracoes) {
  return fotos.map(foto => foto.id === id ? { ...foto, ...alteracoes } : foto);
}

function mensagemErro(error, fallback) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function usePhotoCapture({ userId, persistirFotos, notificar }) {
  const [fotos, setFotos] = useState([]);
  const fotosRef = useRef([]);
  const persistirRef = useRef(persistirFotos);
  const notificarRef = useRef(notificar);

  useEffect(() => {
    persistirRef.current = persistirFotos;
    notificarRef.current = notificar;
  }, [persistirFotos, notificar]);

  const atualizarFotos = useCallback(proxima => {
    const atualizadas = typeof proxima === 'function' ? proxima(fotosRef.current) : proxima;
    fotosRef.current = atualizadas;
    setFotos(atualizadas);
    return atualizadas;
  }, []);

  const salvar = useCallback(async proxima => {
    try {
      await persistirRef.current?.(proxima);
      return true;
    } catch (error) {
      notificarRef.current?.(
        'erro',
        mensagemErro(error, 'Não foi possível salvar a foto no aparelho. Verifique o espaço disponível.')
      );
      return false;
    }
  }, []);

  const restaurarFotos = useCallback(fotosSalvas => {
    const normalizadas = (Array.isArray(fotosSalvas) ? fotosSalvas : [])
      .filter(foto => foto?.blob)
      .map(foto => ({
        ...foto,
        estado: foto.storagePath
          ? 'enviado'
          : foto.estado === 'erro'
            ? 'erro'
            : 'pendente',
        erro: foto.erro || ''
      }));
    atualizarFotos(normalizadas);
  }, [atualizarFotos]);

  const enviarFoto = useCallback(async id => {
    const foto = fotosRef.current.find(item => item.id === id);
    if (!foto || foto.storagePath) return foto;

    if (!(await isDeviceOnline())) {
      const pendentes = atualizarFotos(atual =>
        substituirFoto(atual, id, {
          estado: 'pendente',
          erro: 'Aguardando conexão para enviar.'
        })
      );
      await salvar(pendentes);
      return pendentes.find(item => item.id === id);
    }

    let fotoPreparada = foto;
    try {
      if (foto.blob?.type !== 'image/jpeg') {
        let preparando = atualizarFotos(atual =>
          substituirFoto(atual, id, { estado: 'otimizando', erro: '' })
        );
        if (!(await salvar(preparando))) return preparando.find(item => item.id === id);
        const blob = await otimizarImagem(foto.blob);
        fotoPreparada = { ...foto, blob };
        preparando = atualizarFotos(atual =>
          substituirFoto(atual, id, { blob, estado: 'enviando', erro: '' })
        );
        if (!(await salvar(preparando))) return preparando.find(item => item.id === id);
      } else {
        const enviando = atualizarFotos(atual =>
          substituirFoto(atual, id, { estado: 'enviando', erro: '' })
        );
        if (!(await salvar(enviando))) return enviando.find(item => item.id === id);
      }

      const path = `rascunhos/${userId || 'anonimo'}/${id}.jpg`;
      const { data, error } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(path, fotoPreparada.blob, {
          contentType: 'image/jpeg',
          upsert: true
        });

      if (error) throw error;

      const enviadas = atualizarFotos(atual =>
        substituirFoto(atual, id, {
          blob: fotoPreparada.blob,
          storagePath: data.path,
          estado: 'enviado',
          erro: ''
        })
      );
      await salvar(enviadas);
      return enviadas.find(item => item.id === id);
    } catch (error) {
      const mensagem = mensagemErro(error, 'Não foi possível enviar a foto.');
      const comErro = atualizarFotos(atual =>
        substituirFoto(atual, id, { estado: 'erro', erro: mensagem })
      );
      await salvar(comErro);
      notificarRef.current?.('erro', mensagem);
      return comErro.find(item => item.id === id);
    }
  }, [atualizarFotos, salvar, userId]);

  const processarArquivos = useCallback(async (arquivos, categoria) => {
    const selecionados = Array.from(arquivos || []);
    if (selecionados.length === 0) return;

    if (fotosRef.current.length + selecionados.length > MAX_PHOTOS) {
      notificarRef.current?.('erro', `Limite máximo de ${MAX_PHOTOS} fotos atingido.`);
      return;
    }

    for (const arquivo of selecionados) {
      const id = criarIdFoto();
      let atualizadas = atualizarFotos(atual => [
        ...atual,
        {
          id,
          nome: arquivo.name || 'foto.jpg',
          categoria,
          blob: arquivo,
          storagePath: null,
          estado: 'otimizando',
          erro: ''
        }
      ]);

      try {
        if (!(await salvar(atualizadas))) return;
        const blob = await otimizarImagem(arquivo);
        atualizadas = atualizarFotos(atual =>
          substituirFoto(atual, id, { blob, estado: 'pendente', erro: '' })
        );
        if (!(await salvar(atualizadas))) return;
        await enviarFoto(id);
      } catch (error) {
        const mensagem = mensagemErro(error, 'Não foi possível processar a foto.');
        atualizadas = atualizarFotos(atual =>
          substituirFoto(atual, id, { estado: 'erro', erro: mensagem })
        );
        await salvar(atualizadas);
        notificarRef.current?.('erro', mensagem);
      }
    }
  }, [atualizarFotos, enviarFoto, salvar]);

  const classificarFoto = useCallback(async (id, categoria) => {
    const anterior = fotosRef.current.find(foto => foto.id === id);
    if (!anterior) return;
    const atualizadas = atualizarFotos(atual => substituirFoto(atual, id, { categoria }));
    if (!(await salvar(atualizadas))) {
      atualizarFotos(atual => atual.map(foto =>
        foto.id === id && foto.categoria === categoria
          ? { ...foto, categoria: anterior.categoria }
          : foto
      ));
    }
  }, [atualizarFotos, salvar]);

  const removerFoto = useCallback(async id => {
    const foto = fotosRef.current.find(item => item.id === id);
    if (!foto) return;

    const anteriores = fotosRef.current;
    const restantes = atualizarFotos(atual => atual.filter(item => item.id !== id));
    if (!(await salvar(restantes))) {
      atualizarFotos(anteriores);
      return;
    }

    if (foto.storagePath) {
      const { error } = await supabase.storage
        .from(STORAGE_BUCKET)
        .remove([foto.storagePath]);
      if (error) notificarRef.current?.('erro', 'A foto foi removida da vistoria, mas não do Storage.');
    }
  }, [atualizarFotos, salvar]);

  const enviarPendentes = useCallback(async () => {
    const pendentes = fotosRef.current.filter(foto =>
      !foto.storagePath && ['pendente', 'erro'].includes(foto.estado)
    );

    for (const foto of pendentes) {
      await enviarFoto(foto.id);
    }

    return fotosRef.current;
  }, [enviarFoto]);

  const limparFotos = useCallback(async () => {
    atualizarFotos([]);
    await salvar([]);
  }, [atualizarFotos, salvar]);

  useEffect(() => {
    const aoConectar = () => enviarPendentes();
    window.addEventListener('online', aoConectar);
    return () => window.removeEventListener('online', aoConectar);
  }, [enviarPendentes]);

  return {
    fotos,
    processarArquivos,
    classificarFoto,
    removerFoto,
    restaurarFotos,
    enviarFoto,
    enviarPendentes,
    limparFotos
  };
}
