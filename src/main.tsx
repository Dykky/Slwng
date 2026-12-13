
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { parseSupabaseEnv } from './lib/env';
import './styles.css';

const container = document.getElementById('root');

if (!container) {
  throw new Error('Elemen #root tidak ditemukan di index.html.');
}

const root = createRoot(container);

function showProblem(title: string, lines: string[]) {
  root.render(
    <main className="page narrow">
      <h1>{title}</h1>
      {lines.map((line, index) => (
        <p key={index}>{line}</p>
      ))}
    </main>,
  );
}

async function start() {
  const env = parseSupabaseEnv(import.meta.env);

  if (!env.ok) {
    showProblem('Konfigurasi belum lengkap', [
      ...env.problems,
      'Periksa file .env di folder utama proyek.',
      'Restart server setelah mengubah environment.',
    ]);
    return;
  }

  const [
    { BrowserRouter },
    { default: App },
    { AuthProvider },
  ] = await Promise.all([
    import('react-router'),
    import('./App'),
    import('./context/AuthProvider'),
  ]);

  root.render(
    <StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </StrictMode>,
  );
}

start().catch((error: unknown) => {
  console.error('Application initialization failed:', error);

  showProblem('Aplikasi gagal dimuat', [
    error instanceof Error ? error.message : String(error),
  ]);
});
