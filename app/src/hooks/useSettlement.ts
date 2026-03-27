import { useMemo } from 'react';
import type { Member, Expense, Settlement, MemberBalance, ExpenseBreakdown } from '../types';
import { calculateBreakdowns, calculateBalances, minimizeTransfers } from '../logic/settlementCalculator';

export function useSettlement(members: Member[], expenses: Expense[]) {
  return useMemo(() => {
    if (members.length < 2 || expenses.length < 1) {
      return {
        settlements: [] as Settlement[],
        balances: [] as MemberBalance[],
        breakdowns: [] as ExpenseBreakdown[],
      };
    }

    const breakdowns = calculateBreakdowns(expenses, members);
    const balances = calculateBalances(members, expenses, breakdowns);
    const settlements = minimizeTransfers(balances);

    return { settlements, balances, breakdowns };
  }, [members, expenses]);
}
