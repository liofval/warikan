// === 永続化データ ===

export type SplitMethod = 'equal' | 'amount' | 'ratio';

export interface Member {
  id: string;
  name: string;
}

export interface AmountOverride {
  memberId: string;
  amount: number;
}

export interface RatioOverride {
  memberId: string;
  ratio: number;
}

export interface Expense {
  id: string;
  label: string;
  amount: number;
  payerId: string;
  participantIds: string[];
  splitMethod: SplitMethod;
  amountOverrides?: AmountOverride[];
  ratioOverrides?: RatioOverride[];
}

export interface AppState {
  members: Member[];
  expenses: Expense[];
}

// === 算出データ ===

export interface MemberBalance {
  memberId: string;
  memberName: string;
  totalPaid: number;
  totalOwed: number;
  balance: number;
}

export interface Settlement {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;
}

export interface MemberShare {
  memberId: string;
  memberName: string;
  amount: number;
}

export interface ExpenseBreakdown {
  expenseId: string;
  label: string;
  amount: number;
  payerName: string;
  shares: MemberShare[];
}

// === URL共有データ ===

export interface SharedExpense {
  l: string;
  a: number;
  p: number;
  i: number[];
  s: 'e' | 'a' | 'r';
  ao?: [number, number][];
  ro?: [number, number][];
}

export interface SharedData {
  m: string[];
  e: SharedExpense[];
}

// === ユーティリティ型 ===

export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export type ValidationErrorCode =
  | 'EMPTY_NAME'
  | 'DUPLICATE_NAME'
  | 'INVALID_AMOUNT'
  | 'INVALID_PAYER'
  | 'NO_PARTICIPANTS'
  | 'AMOUNT_EXCEEDED'
  | 'INVALID_RATIO';

export interface ValidationError {
  code: ValidationErrorCode;
  message: string;
  field?: string;
}

export type ShareErrorCode = 'URL_TOO_LONG' | 'DECODE_FAILED' | 'INVALID_DATA';

export interface ShareError {
  code: ShareErrorCode;
  message: string;
}

export interface ExpenseInput {
  label?: string;
  amount: number;
  payerId: string;
  participantIds: string[];
  splitMethod: SplitMethod;
  amountOverrides?: AmountOverride[];
  ratioOverrides?: RatioOverride[];
}

// === Reducer アクション ===

export type AppAction =
  | { type: 'ADD_MEMBER'; name: string }
  | { type: 'UPDATE_MEMBER'; id: string; name: string }
  | { type: 'DELETE_MEMBER'; id: string }
  | { type: 'ADD_EXPENSE'; expense: Omit<Expense, 'id'> }
  | { type: 'UPDATE_EXPENSE'; expense: Expense }
  | { type: 'DELETE_EXPENSE'; id: string }
  | { type: 'LOAD'; state: AppState }
  | { type: 'RESET' };
