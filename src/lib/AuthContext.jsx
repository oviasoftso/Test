import React, { createContext, useState, useContext, useEffect } from 'react';
import { db } from '@/api/base44Client';
import { appParams } from '@/lib/app-params';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [appPublicSettings, setAppPublicSettings] = useState(null);

  useEffect(() => {
    checkAppState();
  }, []);

  const checkAppState = async () => {
    try {
      setIsLoadingPublicSettings(true);
      setAuthError(null);

      // Try to fetch app public settings from the Base44 platform API
      if (appParams.appBaseUrl && appParams.appId) {
        try {
          const response = await fetch(
            `${appParams.appBaseUrl}/api/apps/public/prod/public-settings/by-id/${appParams.appId}`,
            {
              headers: {
                'X-App-Id': appParams.appId,
                ...(appParams.token ? { 'Authorization': `Bearer ${appParams.token}` } : {})
              }
            }
          );

          if (response.ok) {
            const publicSettings = await response.json();
            setAppPublicSettings(publicSettings);

            if (appParams.token) {
              await checkUserAuth();
            } else {
              setIsLoadingAuth(false);
              setIsAuthenticated(false);
            }
            setIsLoadingPublicSettings(false);
            return;
          }

          if (response.status === 403) {
            const data = await response.json();
            if (data?.extra_data?.reason === 'user_not_registered') {
              setAuthError({ type: 'user_not_registered', message: 'User not registered for this app' });
            } else {
              setAuthError({ type: 'auth_required', message: 'Authentication required' });
            }
            setIsLoadingPublicSettings(false);
            setIsLoadingAuth(false);
            return;
          }
        } catch (e) {
          // API not reachable — fall through to local mode
        }
      }

      // No backend available — run in local/demo mode
      setIsLoadingPublicSettings(false);
      setIsLoadingAuth(false);
    } catch (error) {
      console.error('Unexpected error:', error);
      setIsLoadingPublicSettings(false);
      setIsLoadingAuth(false);
    }
  };

  const checkUserAuth = async () => {
    try {
      setIsLoadingAuth(true);
      const currentUser = await db.auth.me();
      if (currentUser) {
        setUser(currentUser);
        setIsAuthenticated(true);
      }
      setIsLoadingAuth(false);
    } catch (error) {
      console.error('User auth check failed:', error);
      setIsLoadingAuth(false);
      setIsAuthenticated(false);
    }
  };

  const logout = (shouldRedirect = true) => {
    setUser(null);
    setIsAuthenticated(false);
    if (shouldRedirect) {
      db.auth.logout(window.location.href);
    } else {
      db.auth.logout();
    }
  };

  const navigateToLogin = () => {
    db.auth.redirectToLogin(window.location.href);
  };

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      isLoadingAuth,
      isLoadingPublicSettings,
      authError,
      appPublicSettings,
      logout,
      navigateToLogin,
      checkAppState
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
