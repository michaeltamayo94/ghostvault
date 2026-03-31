import { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { getCurrentUser } from 'aws-amplify/auth';
import './aws-config.js';
import AuthPage   from './components/AuthPage.jsx';
import VaultPage  from './components/VaultPage.jsx';
import SharePage  from './components/SharePage.jsx';

function GhostVaultApp() {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCurrentUser()
      .then(u => setUser(u))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="loader-wrap">
        <div className="spinner"/>
        <div className="loader-text">Chargement de GhostVault...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage onAuth={() => getCurrentUser().then(setUser)}/>;
  }

  return <VaultPage user={user} onSignOut={() => setUser(null)}/>;
}

export default function App() {
  return (
    <Routes>
      {/* Page publique — accessible sans connexion */}
      <Route path="/share/:linkId" element={<SharePage/>}/>
      {/* App principale */}
      <Route path="*" element={<GhostVaultApp/>}/>
    </Routes>
  );
}
