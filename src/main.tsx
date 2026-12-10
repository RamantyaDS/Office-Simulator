import { createRoot } from 'react-dom/client';
import { bindKeys } from './input';
import { App } from './ui/App';
import './ui/styles.css';
import { game, useUI } from './state';

// for the headless checks and curious players: window.office.game / .ui
(globalThis as unknown as { office: unknown }).office = { game, ui: useUI };

bindKeys();
createRoot(document.getElementById('root')!).render(<App />);
