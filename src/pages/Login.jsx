import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Login = () => {
  const { loginWithGoogle, loginAsGuest, user } = useAuth();
  const navigate = useNavigate();
  const [guestName, setGuestName] = useState('');
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (user) navigate('/laundry');
  }, [user, navigate]);

  useEffect(() => {
    window.handleCredentialResponse = async (response) => {
      try {
        setIsLoading(true);
        setError(null);
        await loginWithGoogle(response.credential);
        navigate('/laundry');
      } catch (err) {
        setError(err.message || 'Google authentication failed');
      } finally {
        setIsLoading(false);
      }
    };

    const script = document.createElement('script');
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);

    script.onload = () => {
      if (window.google) {
        window.google.accounts.id.initialize({
          client_id: "696207814102-mrr5cao3mhk8duchajt0qjoqsjbnomic.apps.googleusercontent.com",
          callback: window.handleCredentialResponse
        });
        window.google.accounts.id.renderButton(
          document.getElementById("login-google"),
          { theme: "outline", size: "large", width: "100%" }
        );
      }
    };
  }, [loginWithGoogle, navigate]);

  const handleGuestLogin = async (e) => {
    e.preventDefault();
    if (!guestName.trim()) {
      setError('Please enter your name for guest access');
      return;
    }
    try {
      setIsLoading(true);
      setError(null);
      await loginAsGuest(guestName.trim());
      navigate('/laundry');
    } catch (err) {
      setError(err.message || 'Guest check-in failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#0d0d0d] flex items-center justify-center px-4 overflow-hidden font-sans">
      {/* Background radial glow decorations */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] rounded-full bg-orange-600/10 blur-[80px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-[400px] h-[400px] rounded-full bg-purple-600/10 blur-[100px] pointer-events-none" />

      {/* Glassmorphic card structure */}
      <div className="w-full max-w-md bg-zinc-900/60 backdrop-blur-xl border border-zinc-800 rounded-3xl p-8 shadow-2xl relative z-10 animate-fade-in">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-orange-500/10 border border-orange-500/20 text-orange-500 text-3xl mb-4">
            🌀
          </div>
          <h1 className="text-4xl font-black text-white tracking-tight font-outfit">IITH Laundry Hub</h1>
          <p className="text-sm text-zinc-400 mt-2 font-medium">IIT Hyderabad Intelligent Laundry Management</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-950/30 border border-red-500/20 rounded-2xl text-red-400 text-xs font-semibold text-center">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="py-12 text-center text-orange-500 font-medium flex flex-col items-center gap-3">
            <svg className="animate-spin h-8 w-8 text-orange-500" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span>Verifying session credentials...</span>
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <label className="block text-[10px] font-extrabold uppercase text-zinc-500 mb-3 tracking-wider text-center">Sign in securely</label>
              <div className="flex justify-center w-full">
                <div id="login-google" className="w-full flex justify-center"></div>
              </div>
            </div>

            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-zinc-850"></div>
              <span className="flex-shrink mx-4 text-zinc-600 text-xs font-bold tracking-widest">OR GUEST CHANNELS</span>
              <div className="flex-grow border-t border-zinc-850"></div>
            </div>

            <form onSubmit={handleGuestLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-2">Guest Student Name</label>
                <input 
                  type="text" 
                  placeholder="Enter your name (e.g. Rohit)" 
                  value={guestName} 
                  onChange={e => setGuestName(e.target.value)} 
                  className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl p-3.5 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 text-white transition-all"
                />
              </div>

              <button 
                type="submit"
                className="w-full py-3.5 bg-orange-600 hover:bg-orange-700 text-white font-extrabold text-sm rounded-xl transition-all duration-200 active:scale-[0.99] shadow-lg shadow-orange-950/40 hover:shadow-orange-900/50"
              >
                Access Guest Dashboard &rarr;
              </button>
            </form>
          </div>
        )}

        <div className="mt-8 text-center border-t border-zinc-800/50 pt-4">
          <p className="text-[10px] text-zinc-500 font-medium uppercase tracking-wider">&copy; 2026 IITH Laundry Services. All Rights Reserved.</p>
        </div>
      </div>
    </div>
  );
};

export default Login;