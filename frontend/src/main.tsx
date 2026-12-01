import { CssBaseline, ThemeProvider } from '@mui/material';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import { App } from './App';
import { installDebugTools } from './api/debugDelay';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { theme } from './theme';

if (import.meta.env.VITE_ENABLE_DEBUG_TOOLS !== 'false') {
  installDebugTools();
}

const container = document.getElementById('root');

if (!container) {
  throw new Error('Не найден контейнер #root');
}

createRoot(container).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AppErrorBoundary>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AppErrorBoundary>
    </ThemeProvider>
  </StrictMode>,
);
