import { createContext, useContext, useEffect, useState } from 'react';
import { ServerConfig, checkServerConfig, getCurrentUser } from '../services/api';
import { User } from '../types';

interface ConfigContextType {
  serverConfig: ServerConfig | null;
  refreshServerConfig: () => Promise<void>;
  loading: boolean;
  currentUser: User | null;
  userLoading: boolean;
  refreshUser: () => Promise<void>;
}

const ConfigContext = createContext<ConfigContextType | undefined>(undefined);

export const useConfig = () => {
  const context = useContext(ConfigContext);
  if (!context) {
    throw new Error('useConfig must be used within a ConfigProvider');
  }
  return context;
};

interface ConfigProviderProps {
  children: React.ReactNode;
}

export const ConfigProvider: React.FC<ConfigProviderProps> = ({ children }) => {
  const [serverConfig, setServerConfig] = useState<ServerConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userLoading, setUserLoading] = useState(true);

  const refreshServerConfig = async () => {
    setLoading(true);
    try {
      const config = await checkServerConfig();
      setServerConfig(config);
    } catch (error) {
      console.error('Error checking server config:', error);
      setServerConfig({
        apiUrl: 'http://localhost:3031', // Default fallback
        status: 'offline',
        timestamp: new Date().toISOString(),
      });
    } finally {
      setLoading(false);
    }
  };

  const refreshUser = async () => {
    setUserLoading(true);
    try {
      const user = await getCurrentUser();
      setCurrentUser(user);
    } catch (error) {
      // User is not authenticated or token is invalid/expired
      setCurrentUser(null);
    } finally {
      setUserLoading(false);
    }
  };

  useEffect(() => {
    refreshServerConfig();
  }, []);

  useEffect(() => {
    // Load current user when component mounts
    refreshUser();
  }, []);

  return (
    <ConfigContext.Provider value={{ serverConfig, refreshServerConfig, loading, currentUser, userLoading, refreshUser }}>
      {children}
    </ConfigContext.Provider>
  );
};