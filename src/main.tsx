import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { UnitProvider } from './context/UnitContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ThemeProvider>
    <UnitProvider>
      <App />
    </UnitProvider>
  </ThemeProvider>
);
