const DATABASE_NAME = 'trucks-vistoria-local';
const DATABASE_VERSION = 1;
const STORE_NAME = 'vistorias-em-andamento';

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
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () => reject(request.error || new Error('Não foi possível abrir o armazenamento local.'));
  });
}

async function executar(operacao, modo = 'readonly') {
  const database = await abrirBanco();

  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, modo);
      const store = transaction.objectStore(STORE_NAME);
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
