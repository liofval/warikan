import { createContext, useContext } from 'react';
import type { AppState, AppAction } from '../types';

interface AppContextType {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
}

export const AppContext = createContext<AppContextType>({
  state: { members: [], expenses: [] },
  dispatch: () => {},
});

export function useAppContext() {
  return useContext(AppContext);
}
