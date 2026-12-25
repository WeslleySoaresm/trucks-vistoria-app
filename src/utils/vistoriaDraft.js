const DATABASE_NAME = 'trucks-vistoria-local';
const DATABASE_VERSION = 2;
const STORE_NAME = 'vistorias-em-andamento';
const PENDING_STORE_NAME = 'vistorias-pendentes';
const METADATA_PREFIX = 'trucks-vistoria:rascunho:';

function abrirBanco() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('Armazenamento local não suportado neste aparelho.'));
      return;
    }

    const request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
      if (!database.objectStoreNames.contains(PENDING_STORE_NAME)) {
        database.createObjectStore(PENDING_STORE_NAME);
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () => reject(request.error || new Error('Não foi possível abrir o armazenamento local.'));
  });
}

async function executar(operacao, modo = 'readonly', storeName = STORE_NAME) {
  const database = await abrirBanco();

  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, modo);
      const store = transaction.objectStore(storeName);
      const request = operacao(store);

      transaction.oncomplete = () => resolve(request?.result);
      transaction.onerror = () => reject(transaction.error || request?.error);
      transaction.onabort = () => reject(transaction.error || request?.error);
    });
  } finally {
    database.close();
  }
}

export function buscarRascunho(chaveUsuario) {
  return executar(store => store.get(chaveUsuario));
}

export function salvarRascunho(chaveUsuario, rascunho) {
  return executar(store => store.put(rascunho, chaveUsuario), 'readwrite');
}

export function excluirRascunho(chaveUsuario) {
  return executar(store => store.delete(chaveUsuario), 'readwrite');
}

export function salvarMetadadosRascunho(chaveUsuario, metadados) {
  localStorage.setItem(`${METADATA_PREFIX}${chaveUsuario}`, JSON.stringify(metadados));
}

export function buscarMetadadosRascunho(chaveUsuario) {
  try {
    const dados = localStorage.getItem(`${METADATA_PREFIX}${chaveUsuario}`);
    return dados ? JSON.parse(dados) : null;
  } catch (error) {
    console.warn('Não foi possível ler os metadados do rascunho local:', error);
    return null;
  }
}

export function excluirMetadadosRascunho(chaveUsuario) {
  localStorage.removeItem(`${METADATA_PREFIX}${chaveUsuario}`);
}

export function salvarVistoriaPendente(chave, vistoria) {
  return executar(store => store.put(vistoria, chave), 'readwrite', PENDING_STORE_NAME);
}

export function listarVistoriasPendentes() {
  return executar(store => store.getAll(), 'readonly', PENDING_STORE_NAME);
}

export function excluirVistoriaPendente(chave) {
  return executar(store => store.delete(chave), 'readwrite', PENDING_STORE_NAME);
}

export async function migrarFilaOfflineLegada(chaveUsuario) {
  const legado = JSON.parse(localStorage.getItem('fila_vistorias_offline') || '[]');
  if (!Array.isArray(legado) || legado.length === 0) return;

  for (const item of legado) {
    const fotos = [];
    for (const base64 of item.fotosBase64 || []) {
      const response = await fetch(base64);
      const blob = await response.blob();
      fotos.push({
        id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        blob,
        storagePath: null,
        estado: 'pendente'
      });
    }

    const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    await salvarVistoriaPendente(id, {
      id,
      usuario: chaveUsuario,
      payload: item.payload,
      fotos
    });
  }

  localStorage.removeItem('fila_vistorias_offline');
}
