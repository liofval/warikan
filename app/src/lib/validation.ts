import type { ExpenseInput, Member, Result, ValidationError } from '../types';

function Ok<T>(value: T): Result<T, ValidationError> {
  return { ok: true, value };
}

function Err(code: ValidationError['code'], message: string, field?: string): Result<never, ValidationError> {
  return { ok: false, error: { code, message, field } };
}

export function validateMemberName(
  name: string,
  existingNames: string[],
  excludeName?: string,
): Result<string, ValidationError> {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return Err('EMPTY_NAME', '名前を入力してください', 'name');
  }
  const duplicate = existingNames.some(
    (n) => n !== excludeName && n === trimmed,
  );
  if (duplicate) {
    return Err('DUPLICATE_NAME', '同じ名前のメンバーがいます', 'name');
  }
  return Ok(trimmed);
}

export function validateExpenseInput(
  input: ExpenseInput,
  members: Member[],
): Result<ExpenseInput, ValidationError> {
  if (!Number.isInteger(input.amount) || input.amount < 1) {
    return Err('INVALID_AMOUNT', '金額を入力してください', 'amount');
  }

  const memberIds = new Set(members.map((m) => m.id));
  if (!input.payerId || !memberIds.has(input.payerId)) {
    return Err('INVALID_PAYER', '支払った人を選択してください', 'payerId');
  }

  if (!input.participantIds || input.participantIds.length === 0) {
    return Err('NO_PARTICIPANTS', '関わった人を1人以上選択してください', 'participantIds');
  }

  if (input.splitMethod === 'amount' && input.amountOverrides) {
    const fixedTotal = input.amountOverrides.reduce((sum, o) => sum + o.amount, 0);
    if (fixedTotal > input.amount) {
      const exceeded = fixedTotal - input.amount;
      return Err('AMOUNT_EXCEEDED', `合計が¥${exceeded.toLocaleString()}超過しています`, 'amountOverrides');
    }
  }

  if (input.splitMethod === 'ratio' && input.ratioOverrides) {
    const invalid = input.ratioOverrides.some((o) => o.ratio <= 0);
    if (invalid) {
      return Err('INVALID_RATIO', '倍率は0より大きい値を指定してください', 'ratioOverrides');
    }
  }

  return Ok(input);
}
