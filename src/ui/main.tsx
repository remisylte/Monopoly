import { createRoot } from 'react-dom/client';
import './style.css';
import { App } from './App';
import { isConfigured } from '../firebase/config';

const root = createRoot(document.getElementById('root')!);
// Sin configuración de Firebase se juega en local.
if (isConfigured) {
  import('../firebase/adapter').then((m) => m.createFirebaseAdapter())
    .then((online) => root.render(<App online={online} />))
    .catch(() => root.render(<App />)); // sin conexión: partida local
} else root.render(<App />);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js');
