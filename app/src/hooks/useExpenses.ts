import { useCallback } from 'react';
import type { AppState, AppAction, Expense, ExpenseInput, Result, ValidationError } from '../types';
import { validateExpenseInput } from '../lib/validation';
import { generateExpenseLabel } from '../lib/format';

export function useExpenses(
  state: AppState,
  dispatch: React.Dispatch<AppAction>,
) {
  const { expenses, members } = state;

  const addExpense = useCallback(
    (input: ExpenseInput): Result<Expense, ValidationError> => {
      const result = validateExpenseInput(input, members);
      if (!result.ok) return result;

      const label = input.label?.trim() || generateExpenseLabel(expenses.length + 1);
      const expense: Omit<Expense, 'id'> = {
        label,
        amount: input.amount,
        payerId: input.payerId,
        participantIds: input.participantIds,
        splitMethod: input.splitMethod,
        amountOverrides: input.amountOverrides,
        ratioOverrides: input.ratioOverrides,
      };
      dispatch({ type: 'ADD_EXPENSE', expense });
      return { ok: true, value: { ...expense, id: '' } };
    },
    [members, expenses.length, dispatch],
  );

  const updateExpense = useCallback(
    (id: string, input: ExpenseInput): Result<Expense, ValidationError> => {
      const result = validateExpenseInput(input, members);
      if (!result.ok) return result;

      const label = input.label?.trim() || generateExpenseLabel(expenses.findIndex((e) => e.id === id) + 1);
      const expense: Expense = {
        id,
        label,
        amount: input.amount,
        payerId: input.payerId,
        participantIds: input.participantIds,
        splitMethod: input.splitMethod,
        amountOverrides: input.amountOverrides,
        ratioOverrides: input.ratioOverrides,
      };
      dispatch({ type: 'UPDATE_EXPENSE', expense });
      return { ok: true, value: expense };
    },
    [members, expenses, dispatch],
  );

  const deleteExpense = useCallback(
    (id: string) => {
      dispatch({ type: 'DELETE_EXPENSE', id });
    },
    [dispatch],
  );

  const getExpense = useCallback(
    (id: string): Expense | undefined => {
      return expenses.find((e) => e.id === id);
    },
    [expenses],
  );

  return { expenses, addExpense, updateExpense, deleteExpense, getExpense };
}
