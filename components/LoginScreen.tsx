
import React, { useState } from 'react';
import MikasaCore from './MikasaCore';

interface LoginScreenProps {
  onLogin: (username: string) => void;
}

const LoginScreen: React.FC<LoginScreenProps> = ({ onLogin }) => {
  const [username, setUsername] = useState('');

  const handleGoogleLogin = () => {
    // In a real app, this would trigger the Google OAuth flow.
    // For this simulation, we'll log in with a generic name.
    onLogin('Google User');
  };

  const handleNameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim()) {
      onLogin(username.trim());
    }
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#0A0A0B] text-white p-6 relative overflow-hidden">
      <div className="absolute inset-0 neural-gradient opacity-50"></div>
      <div className="vignette"></div>
      
      <div className="z-10 text-center flex flex-col items-center">
        <div className="mb-8 floating">
          <MikasaCore status="standby" size={150} />
        </div>

        <h1 className="outfit text-4xl sm:text-5xl font-extrabold tracking-tight mb-2">
          Mikasa AI
        </h1>
        <p className="text-sm sm:text-base text-white/50 mb-12 max-w-sm">
          Establish a neural link to begin. Please select your preferred connection method.
        </p>

        <div className="w-full max-w-sm flex flex-col gap-6">
          <button
            onClick={handleGoogleLogin}
            className="w-full bg-white text-black rounded-full py-3.5 flex items-center justify-center gap-3 text-sm font-bold hover:scale-105 active:scale-95 transition-all shadow-lg"
          >
            <svg className="w-5 h-5" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
              <path fill="none" d="M0 0h48v48H0z"></path>
            </svg>
            Sign in with Google
          </button>

          <div className="flex items-center gap-4">
            <div className="flex-1 h-px bg-white/10"></div>
            <span className="text-xs font-bold text-white/30 uppercase">Or</span>
            <div className="flex-1 h-px bg-white/10"></div>
          </div>
          
          <form onSubmit={handleNameSubmit} className="flex flex-col gap-6">
            <div className="relative">
              <label htmlFor="username-input" className="sr-only">Enter Your Name</label>
              <i className="fa-solid fa-user absolute top-1/2 -translate-y-1/2 left-5 text-white/20" aria-hidden="true"></i>
              <input
                type="text"
                id="username-input"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter Your Name"
                required
                className="w-full bg-white/5 border border-white/10 rounded-full py-4 pl-12 pr-6 text-center outfit font-semibold text-base focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 outline-none transition-all"
              />
            </div>
            <button
              type="submit"
              disabled={!username.trim()}
              className="w-full bg-gradient-to-r from-emerald-500 to-emerald-700 text-white rounded-full py-4 text-sm font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-lg shadow-emerald-900/40 disabled:opacity-50"
            >
              Connect
            </button>
          </form>

        </div>
      </div>
    </div>
  );
};

export default LoginScreen;
