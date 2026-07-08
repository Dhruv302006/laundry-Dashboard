import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedAuth = localStorage.getItem('googleSignedIn');
    const savedName = localStorage.getItem('userName');
    
    if (savedAuth === 'true' && savedName) {
      setUser({ name: savedName });
    }
    setLoading(false);
  }, []);

  const login = (name) => {
    localStorage.setItem('googleSignedIn', 'true');
    localStorage.setItem('userName', name);
    setUser({ name });
  };

  const logout = () => {
    localStorage.removeItem('googleSignedIn');
    localStorage.removeItem('userName');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);