import type { Expense, Member, MemberShare } from '../types';

export function calculateEqualSplit(
  amount: number,
  participantCount: number,
): { perPerson: number; remainder: number } {
  const perPerson = Math.floor(amount / participantCount);
  const remainder = amount - perPerson * participantCount;
  return { perPerson, remainder };
}

export function calculateAmountSplit(
  totalAmount: number,
  participantIds: string[],
  overrides: { memberId: string; amount: number }[],
  members: Member[],
): MemberShare[] {
  const overrideMap = new Map(overrides.map((o) => [o.memberId, o.amount]));
  const fixedTotal = overrides.reduce((sum, o) => sum + o.amount, 0);
  const remaining = totalAmount - fixedTotal;
  const unfixedIds = participantIds.filter((id) => !overrideMap.has(id));
  const { perPerson } = unfixedIds.length > 0
    ? calculateEqualSplit(remaining, unfixedIds.length)
    : { perPerson: 0 };

  const nameMap = new Map(members.map((m) => [m.id, m.name]));

  return participantIds.map((id) => ({
    memberId: id,
    memberName: nameMap.get(id) ?? '',
    amount: overrideMap.has(id) ? overrideMap.get(id)! : perPerson,
  }));
}

export function calculateRatioSplit(
  totalAmount: number,
  participantIds: string[],
  overrides: { memberId: string; ratio: number }[],
  members: Member[],
): MemberShare[] {
  const ratioMap = new Map(overrides.map((o) => [o.memberId, o.ratio]));
  const ratios = participantIds.map((id) => ratioMap.get(id) ?? 1);
  const ratioSum = ratios.reduce((sum, r) => sum + r, 0);
  const nameMap = new Map(members.map((m) => [m.id, m.name]));

  return participantIds.map((id, i) => ({
    memberId: id,
    memberName: nameMap.get(id) ?? '',
    amount: Math.floor((totalAmount / ratioSum) * ratios[i]),
  }));
}

export function calculateShares(expense: Expense, members: Member[]): MemberShare[] {
  const nameMap = new Map(members.map((m) => [m.id, m.name]));

  switch (expense.splitMethod) {
    case 'equal': {
      const { perPerson } = calculateEqualSplit(expense.amount, expense.participantIds.length);
      return expense.participantIds.map((id) => ({
        memberId: id,
        memberName: nameMap.get(id) ?? '',
        amount: perPerson,
      }));
    }
    case 'amount':
      return calculateAmountSplit(
        expense.amount,
        expense.participantIds,
        expense.amountOverrides ?? [],
        members,
      );
    case 'ratio':
      return calculateRatioSplit(
        expense.amount,
        expense.participantIds,
        expense.ratioOverrides ?? [],
        members,
      );
  }
}
