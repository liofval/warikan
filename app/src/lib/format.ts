export function formatCurrency(amount: number): string {
  return `¥${amount.toLocaleString()}`;
}

export function formatBalance(balance: number): string {
  if (balance > 0) return `+${formatCurrency(balance)}（受取）`;
  if (balance < 0) return `-${formatCurrency(Math.abs(balance))}（支払）`;
  return '±¥0';
}

export function generateExpenseLabel(index: number): string {
  return `お会計${index}`;
}
