import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import Dashboard from './Dashboard';
import './index.css';

const params = new URLSearchParams(window.location.search);
const hash = window.location.hash;
const isDashboard = params.get('view') === 'dashboard' || hash.includes('dashboard');

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isDashboard ? <Dashboard /> : <App />}
  </React.StrictMode>
);
