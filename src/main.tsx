import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { RunnerProvider } from './state/RunnerContext';
import App from './App';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('The application root element is missing.');

createRoot(root).render(
  <React.StrictMode>
    <BrowserRouter>
      <RunnerProvider>
        <App />
      </RunnerProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
