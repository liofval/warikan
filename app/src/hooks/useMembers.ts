import { useCallback } from 'react';
import type { AppState, AppAction, Member, Result, ValidationError } from '../types';
import { validateMemberName } from '../lib/validation';

export function useMembers(
  state: AppState,
  dispatch: React.Dispatch<AppAction>,
) {
  const { members, expenses } = state;

  const addMember = useCallback(
    (name: string): Result<Member, ValidationError> => {
      const result = validateMemberName(
        name,
        members.map((m) => m.name),
      );
      if (!result.ok) return result;
      dispatch({ type: 'ADD_MEMBER', name: result.value });
      // Return a placeholder — the actual member with ID is in state after dispatch
      return { ok: true, value: { id: '', name: result.value } };
    },
    [members, dispatch],
  );

  const updateMember = useCallback(
    (id: string, name: string): Result<Member, ValidationError> => {
      const current = members.find((m) => m.id === id);
      const result = validateMemberName(
        name,
        members.map((m) => m.name),
        current?.name,
      );
      if (!result.ok) return result;
      dispatch({ type: 'UPDATE_MEMBER', id, name: result.value });
      return { ok: true, value: { id, name: result.value } };
    },
    [members, dispatch],
  );

  const canDeleteMember = useCallback(
    (id: string): boolean => {
      return !expenses.some(
        (e) => e.payerId === id || e.participantIds.includes(id),
      );
    },
    [expenses],
  );

  const deleteMember = useCallback(
    (id: string): boolean => {
      if (!canDeleteMember(id)) return false;
      dispatch({ type: 'DELETE_MEMBER', id });
      return true;
    },
    [canDeleteMember, dispatch],
  );

  return { members, addMember, updateMember, deleteMember, canDeleteMember };
}
