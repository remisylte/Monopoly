import { Component, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import { App } from './App';
import { isConfigured } from '../firebase/config';
import type { RoomAdapter } from '../online/rooms';

const MODE = 'monopoly-online';
let adapter: Promise<RoomAdapter> | undefined;

function Root() {
  const [online, setOnline] = useState<RoomAdapter>();
  const [status, setStatus] = useState('');
  const connect = async () => {
    setStatus('Conectando…');
    try {
      adapter ??= import('../firebase/adapter').then((m) => m.createFirebaseAdapter());
      setOnline(await adapter);
      setStatus('');
      try { localStorage.setItem(MODE, '1'); } catch { /* sin guardado */ }
    } catch (e) {
      adapter = undefined; // permite reintentar
      console.error(e);
      setStatus(`No se pudo conectar: ${(e as Error).message}`);
    }
  };
  const back = () => {
    setOnline(undefined);
    try { localStorage.removeItem(MODE); } catch { /* sin guardado */ }
  };
  // Si estaba en línea, vuelve a conectar al recargar.
  useEffect(() => { try { if (isConfigured && localStorage.getItem(MODE)) connect(); } catch { /* sin guardado */ } }, []);
  return <App key={online ? 'on' : 'off'} online={online} goOnline={isConfigured ? connect : undefined} back={back} status={status} />;
}

// Si algo falla al dibujar, muestra el error en vez de dejar la pantalla vacía.
class Guard extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    const reset = () => {
      try { localStorage.removeItem(MODE); localStorage.removeItem('monopoly-room'); } catch { /* sin guardado */ }
      location.reload();
    };
    return <main><h1>Algo falló</h1><p>{this.state.error.message}</p><button className="main" onClick={reset}>Volver al inicio</button></main>;
  }
}

createRoot(document.getElementById('root')!).render(<Guard><Root /></Guard>);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js');
