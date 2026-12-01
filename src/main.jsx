import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from '@/App.jsx';
import { BUILDINGS_URL } from '@/lib/brand';
import '@fontsource/big-shoulders-display/latin-900';
import '@fontsource/big-shoulders-display/latin-700';
import '@fontsource/poppins/latin-300';
import '@fontsource/poppins/latin-400';
import '@fontsource/poppins/latin-500';
import '@fontsource/poppins/latin-600';
import '@fontsource/barlow/latin-400';
import '@/index.css';

document.documentElement.style.setProperty('--buildings', `url("${BUILDINGS_URL}")`);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
