import type { Expense, Member, MemberBalance, Settlement, ExpenseBreakdown } from '../types';
import { calculateShares } from './splitCalculator';

export function calculateBreakdowns(
  expenses: Expense[],
  members: Member[],
): ExpenseBreakdown[] {
  const nameMap = new Map(members.map((m) => [m.id, m.name]));

  return expenses.map((expense) => ({
    expenseId: expense.id,
    label: expense.label,
    amount: expense.amount,
    payerName: nameMap.get(expense.payerId) ?? '',
    shares: calculateShares(expense, members),
  }));
}

export function calculateBalances(
  members: Member[],
  expenses: Expense[],
  breakdowns: ExpenseBreakdown[],
): MemberBalance[] {
  const paidMap = new Map<string, number>();
  const owedMap = new Map<string, number>();

  for (const expense of expenses) {
    paidMap.set(expense.payerId, (paidMap.get(expense.payerId) ?? 0) + expense.amount);
  }

  for (const breakdown of breakdowns) {
    for (const share of breakdown.shares) {
      owedMap.set(share.memberId, (owedMap.get(share.memberId) ?? 0) + share.amount);
    }
  }

  return members.map((m) => {
    const totalPaid = paidMap.get(m.id) ?? 0;
    const totalOwed = owedMap.get(m.id) ?? 0;
    return {
      memberId: m.id,
      memberName: m.name,
      totalPaid,
      totalOwed,
      balance: totalPaid - totalOwed,
    };
  });
}

export function minimizeTransfers(balances: MemberBalance[]): Settlement[] {
  const creditors: { id: string; name: string; amount: number }[] = [];
  const debtors: { id: string; name: string; amount: number }[] = [];

  for (const b of balances) {
    if (b.balance > 0) {
      creditors.push({ id: b.memberId, name: b.memberName, amount: b.balance });
    } else if (b.balance < 0) {
      debtors.push({ id: b.memberId, name: b.memberName, amount: -b.balance });
    }
  }

  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const settlements: Settlement[] = [];
  let ci = 0;
  let di = 0;

  while (ci < creditors.length && di < debtors.length) {
    const creditor = creditors[ci];
    const debtor = debtors[di];
    const transferAmount = Math.min(creditor.amount, debtor.amount);

    if (transferAmount > 0) {
      settlements.push({
        fromId: debtor.id,
        fromName: debtor.name,
        toId: creditor.id,
        toName: creditor.name,
        amount: transferAmount,
      });
    }

    creditor.amount -= transferAmount;
    debtor.amount -= transferAmount;

    if (creditor.amount === 0) ci++;
    if (debtor.amount === 0) di++;
  }

  settlements.sort((a, b) => b.amount - a.amount);
  return settlements;
}
