
import React, { useState, useEffect } from 'react';
import { MikasaNeuralProvider } from './components/MikasaNeuralCore';
import LoginScreen from './components/LoginScreen';
import AppLayout from './components/AppLayout';

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<{ name: string; initial: string } | null>(null);

  useEffect(() => {
    // Check for a logged-in user on mount
    const savedUser = localStorage.getItem('mikasa_user');
    if (savedUser) {
      setCurrentUser({
        name: savedUser,
        initial: savedUser.charAt(0).toUpperCase(),
      });
    }
  }, []);

  const handleLogin = (username: string) => {
    if (username.trim()) {
      localStorage.setItem('mikasa_user', username.trim());
      setCurrentUser({
        name: username.trim(),
        initial: username.trim().charAt(0).toUpperCase(),
      });
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('mikasa_user');
    setCurrentUser(null);
  };

  return (
    <MikasaNeuralProvider>
      {currentUser ? (
        <AppLayout currentUser={currentUser} onLogout={handleLogout} />
      ) : (
        <LoginScreen onLogin={handleLogin} />
      )}
    </MikasaNeuralProvider>
  );
};

export default App;
