import React from 'react';
import { TenantProvider } from './contexts/TenantContext';
import { ToastProvider } from './contexts/ToastContext';
import AdminDashboard from './components/AdminDashboard';
import Login from './components/Login';
import './App.css';

function App() {
  const [isLoggedIn, setIsLoggedIn] = React.useState(() => {
    const saved = localStorage.getItem('isLoggedIn');
    return saved === 'true';
  });

  return (
    <div className="App">
      <ToastProvider>
        <TenantProvider>
          {isLoggedIn ? (
          <AdminDashboard onLogout={() => {
            localStorage.removeItem('isLoggedIn');
            localStorage.removeItem('currentTenantId');
            setIsLoggedIn(false);
          }} />
        ) : (
          <Login onLogin={() => setIsLoggedIn(true)} />
        )}
        </TenantProvider>
      </ToastProvider>
    </div>
  );
}

export default App;
