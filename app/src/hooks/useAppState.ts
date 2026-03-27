import { useReducer, useEffect } from 'react';
import type { AppState, AppAction } from '../types';
import { save, load } from '../lib/storage';

function generateId(): string {
  return crypto.randomUUID();
}

function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'ADD_MEMBER':
      return {
        ...state,
        members: [...state.members, { id: generateId(), name: action.name }],
      };
    case 'UPDATE_MEMBER':
      return {
        ...state,
        members: state.members.map((m) =>
          m.id === action.id ? { ...m, name: action.name } : m,
        ),
      };
    case 'DELETE_MEMBER':
      return {
        ...state,
        members: state.members.filter((m) => m.id !== action.id),
      };
    case 'ADD_EXPENSE':
      return {
        ...state,
        expenses: [...state.expenses, { ...action.expense, id: generateId() }],
      };
    case 'UPDATE_EXPENSE':
      return {
        ...state,
        expenses: state.expenses.map((e) =>
          e.id === action.expense.id ? action.expense : e,
        ),
      };
    case 'DELETE_EXPENSE':
      return {
        ...state,
        expenses: state.expenses.filter((e) => e.id !== action.id),
      };
    case 'LOAD':
      return action.state;
    case 'RESET':
      return { members: [], expenses: [] };
    default:
      return state;
  }
}

export function useAppState() {
  const [state, dispatch] = useReducer(appReducer, { members: [], expenses: [] });

  // Load from LocalStorage on mount
  useEffect(() => {
    const saved = load();
    if (saved.members.length > 0 || saved.expenses.length > 0) {
      dispatch({ type: 'LOAD', state: saved });
    }
  }, []);

  // Save to LocalStorage on every state change (skip initial empty state)
  useEffect(() => {
    if (state.members.length > 0 || state.expenses.length > 0) {
      save(state);
    }
  }, [state]);

  return { state, dispatch };
}
