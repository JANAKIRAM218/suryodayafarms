import React, { createContext, useContext, useEffect, useRef } from 'react';
import { useAuthStore } from '../../store/useAuthStore';

const AuthContext = createContext(null);

export const useOtpProvider = () => {
  return useContext(AuthContext);
};

export const AuthProvider = ({ children }) => {
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const hasInitializedAuth = useRef(false);

  useEffect(() => {
    if (!hasInitializedAuth.current) {
      hasInitializedAuth.current = true;
      checkAuth();
    }
  }, [checkAuth]);

  return (
    <AuthContext.Provider value={{}}>
      {children}
    </AuthContext.Provider>
  );
};
