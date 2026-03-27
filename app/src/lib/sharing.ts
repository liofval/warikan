import type { AppState, SharedData, SharedExpense, Result, ShareError, Expense } from '../types';

const MAX_URL_LENGTH = 2000;

function Ok<T>(value: T): Result<T, ShareError> {
  return { ok: true, value };
}

function Err(code: ShareError['code'], message: string): Result<never, ShareError> {
  return { ok: false, error: { code, message } };
}

function toSharedData(state: AppState): SharedData {
  const memberNames = state.members.map((m) => m.name);
  const memberIdToIndex = new Map(state.members.map((m, i) => [m.id, i]));

  const expenses: SharedExpense[] = state.expenses.map((e) => {
    const se: SharedExpense = {
      l: e.label,
      a: e.amount,
      p: memberIdToIndex.get(e.payerId) ?? 0,
      i: e.participantIds.map((id) => memberIdToIndex.get(id) ?? 0),
      s: e.splitMethod === 'equal' ? 'e' : e.splitMethod === 'amount' ? 'a' : 'r',
    };
    if (e.splitMethod === 'amount' && e.amountOverrides?.length) {
      se.ao = e.amountOverrides.map((o) => [memberIdToIndex.get(o.memberId) ?? 0, o.amount]);
    }
    if (e.splitMethod === 'ratio' && e.ratioOverrides?.length) {
      se.ro = e.ratioOverrides.map((o) => [memberIdToIndex.get(o.memberId) ?? 0, o.ratio]);
    }
    return se;
  });

  return { m: memberNames, e: expenses };
}

function fromSharedData(data: SharedData): AppState {
  const members = data.m.map((name, i) => ({
    id: `shared-${i}`,
    name,
  }));

  const expenses: Expense[] = data.e.map((se, i) => {
    const expense: Expense = {
      id: `shared-expense-${i}`,
      label: se.l,
      amount: se.a,
      payerId: members[se.p]?.id ?? '',
      participantIds: se.i.map((idx) => members[idx]?.id ?? ''),
      splitMethod: se.s === 'e' ? 'equal' : se.s === 'a' ? 'amount' : 'ratio',
    };
    if (se.ao) {
      expense.amountOverrides = se.ao.map(([idx, amount]) => ({
        memberId: members[idx]?.id ?? '',
        amount,
      }));
    }
    if (se.ro) {
      expense.ratioOverrides = se.ro.map(([idx, ratio]) => ({
        memberId: members[idx]?.id ?? '',
        ratio,
      }));
    }
    return expense;
  });

  return { members, expenses };
}

export function encodeShareURL(state: AppState, baseURL: string): Result<string, ShareError> {
  try {
    const shared = toSharedData(state);
    const json = JSON.stringify(shared);
    const base64 = btoa(unescape(encodeURIComponent(json)));
    const url = `${baseURL}/#/shared?data=${base64}`;
    if (url.length > MAX_URL_LENGTH) {
      return Err('URL_TOO_LONG', 'データが大きすぎます');
    }
    return Ok(url);
  } catch {
    return Err('URL_TOO_LONG', 'データが大きすぎます');
  }
}

export function decodeShareURL(dataParam: string): Result<AppState, ShareError> {
  try {
    const json = decodeURIComponent(escape(atob(dataParam)));
    const parsed = JSON.parse(json);
    if (!parsed || !Array.isArray(parsed.m) || !Array.isArray(parsed.e)) {
      return Err('INVALID_DATA', 'データが読み込めませんでした');
    }
    return Ok(fromSharedData(parsed as SharedData));
  } catch {
    return Err('DECODE_FAILED', 'データが読み込めませんでした');
  }
}
