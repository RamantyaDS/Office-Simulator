import { createRoot } from 'react-dom/client';
import { bindKeys } from './input';
import { App } from './ui/App';
import './ui/styles.css';

bindKeys();
createRoot(document.getElementById('root')!).render(<App />);
