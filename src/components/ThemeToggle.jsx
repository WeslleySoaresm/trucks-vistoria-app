import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { aplicarTema } from '../utils/theme';

const STORAGE_KEY = 'checkfrota:theme';

function temaInicial() {
  try {
    return localStorage.getItem(STORAGE_KEY)
      || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  } catch {
    return 'light';
  }
}

export default function ThemeToggle() {
  const [tema, setTema] = useState(temaInicial);
  const escuro = tema === 'dark';

  useEffect(() => {
    aplicarTema(tema);
    try {
      localStorage.setItem(STORAGE_KEY, tema);
    } catch (error) {
      console.warn('Não foi possível salvar o tema selecionado:', error);
    }
  }, [tema]);

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={() => setTema(escuro ? 'light' : 'dark')}
      aria-label={escuro ? 'Ativar tema claro' : 'Ativar tema escuro'}
      title={escuro ? 'Tema claro' : 'Tema escuro'}
    >
      {escuro ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
