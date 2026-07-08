import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Login = () => {
  const { login, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) navigate('/laundry');
  }, [user, navigate]);

  useEffect(() => {
    window.handleCredentialResponse = (response) => {
      const payload = JSON.parse(atob(response.credential.split('.')[1]));
      const fullName = payload.name || payload.email || 'User';
      const firstName = fullName.split(/\s+|_|\./)[0];
      login(firstName);
      navigate('/laundry');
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
          { theme: "outline", size: "large" }
        );
      }
    };
  }, [login, navigate]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-zinc-950 px-4">
      <div className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl text-center">
        <h1 className="text-3xl font-extrabold text-orange-500 mb-1 tracking-tight">IITH Dashboard</h1>
        <p className="text-xs text-zinc-400 mb-8 font-medium uppercase tracking-wider">Laundry Hub</p>
        
        <div className="flex justify-center mb-5">
          <div id="login-google"></div>
        </div>

        <div className="text-zinc-600 my-4 text-xs font-bold tracking-widest">OR</div>

        <button 
          onClick={() => { login('Guest Student'); navigate('/laundry'); }}
          className="w-full py-3 px-4 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-xl transition-all duration-200 active:scale-[0.98] shadow-lg shadow-orange-950/40"
        >
          Continue as Guest
        </button>
      </div>
    </div>
  );
};

export default Login;