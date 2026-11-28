import { createContext, useContext } from 'react';

export const StoreWorkspaceContext = createContext({ store: null, basePath: '/panel' });
export const useStoreWorkspace = () => useContext(StoreWorkspaceContext);
