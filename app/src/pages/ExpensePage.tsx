import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useAppContext } from '../components/AppContext';
import { useExpenses } from '../hooks/useExpenses';
import { formatCurrency } from '../lib/format';
import { calculateEqualSplit } from '../logic/splitCalculator';
import type { SplitMethod, AmountOverride, RatioOverride } from '../types';

export default function ExpensePage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { state, dispatch } = useAppContext();
  const { addExpense, updateExpense, deleteExpense, getExpense } = useExpenses(state, dispatch);
  const { members } = state;

  const existing = isEdit ? getExpense(id!) : undefined;

  const [label, setLabel] = useState(existing?.label ?? '');
  const [amount, setAmount] = useState(existing?.amount?.toString() ?? '');
  const [payerId, setPayerId] = useState(existing?.payerId ?? '');
  const [participantIds, setParticipantIds] = useState<string[]>(
    existing?.participantIds ?? members.map((m) => m.id),
  );
  const [splitMethod, setSplitMethod] = useState<SplitMethod>(existing?.splitMethod ?? 'equal');
  const [amountOverrides, setAmountOverrides] = useState<AmountOverride[]>(
    existing?.amountOverrides ?? [],
  );
  const [ratioOverrides, setRatioOverrides] = useState<RatioOverride[]>(
    existing?.ratioOverrides ?? members.map((m) => ({ memberId: m.id, ratio: 1 })),
  );
  const [error, setError] = useState('');

  const parsedAmount = parseInt(amount) || 0;
  const allSelected = participantIds.length === members.length;

  const toggleParticipant = (mid: string) => {
    setParticipantIds((prev) =>
      prev.includes(mid) ? prev.filter((id) => id !== mid) : [...prev, mid],
    );
  };

  const toggleAll = () => {
    setParticipantIds(allSelected ? [] : members.map((m) => m.id));
  };

  // Reset overrides when participants change
  useEffect(() => {
    if (splitMethod === 'ratio') {
      setRatioOverrides((prev) => {
        const existing = new Map(prev.map((o) => [o.memberId, o.ratio]));
        return participantIds.map((id) => ({
          memberId: id,
          ratio: existing.get(id) ?? 1,
        }));
      });
    }
    if (splitMethod === 'amount') {
      setAmountOverrides((prev) => prev.filter((o) => participantIds.includes(o.memberId)));
    }
  }, [participantIds, splitMethod]);

  const handleSubmit = () => {
    const input = {
      label: label.trim() || undefined,
      amount: parsedAmount,
      payerId,
      participantIds,
      splitMethod,
      amountOverrides: splitMethod === 'amount' ? amountOverrides : undefined,
      ratioOverrides: splitMethod === 'ratio' ? ratioOverrides : undefined,
    };

    const result = isEdit
      ? updateExpense(id!, input)
      : addExpense(input);

    if (result.ok) {
      navigate('/');
    } else if (!result.ok) {
      setError(result.error.message);
    }
  };

  const handleDelete = () => {
    if (window.confirm('このお会計を削除しますか？')) {
      deleteExpense(id!);
      navigate('/');
    }
  };

  const isValid = parsedAmount >= 1 && payerId && participantIds.length >= 1;

  return (
    <>
      <header className="header">
        <button className="header-back" onClick={() => navigate('/')}>
          ← 戻る
        </button>
        <span className="header-title">{isEdit ? 'お会計を編集' : 'お会計を追加'}</span>
        <span style={{ width: 48 }} />
      </header>
      <div className="page">
        {/* Label */}
        <div className="input-group">
          <label className="input-label">お会計名（任意）</label>
          <input
            className="input"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="例: 1次会、ランチ、タクシー"
          />
        </div>

        {/* Amount */}
        <div className="input-group">
          <label className="input-label">金額</label>
          <div className="input-prefix">
            <input
              className="input input-amount"
              value={amount}
              onChange={(e) => { setAmount(e.target.value.replace(/[^0-9]/g, '')); setError(''); }}
              inputMode="numeric"
              placeholder="0"
            />
          </div>
        </div>

        {/* Payer */}
        <div className="input-group">
          <label className="input-label">支払った人</label>
          <div className="chips">
            {members.map((m) => (
              <button
                key={m.id}
                className={`chip ${payerId === m.id ? 'chip--selected' : ''}`}
                onClick={() => setPayerId(m.id)}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>

        {/* Participants */}
        <div className="input-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <label className="input-label" style={{ margin: 0 }}>関わった人</label>
            <button className="chip-toggle" onClick={toggleAll}>
              {allSelected ? '全員解除' : '全員選択'}
            </button>
          </div>
          <div className="chips">
            {members.map((m) => (
              <button
                key={m.id}
                className={`chip ${participantIds.includes(m.id) ? 'chip--selected' : ''}`}
                onClick={() => toggleParticipant(m.id)}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>

        {/* Split Method */}
        <div className="input-group">
          <label className="input-label">配分方式</label>
          <div className="segment">
            {(['equal', 'amount', 'ratio'] as SplitMethod[]).map((method) => (
              <button
                key={method}
                className={`segment-item ${splitMethod === method ? 'segment-item--active' : ''}`}
                onClick={() => setSplitMethod(method)}
              >
                {method === 'equal' ? '均等割り' : method === 'amount' ? '金額指定' : '倍率指定'}
              </button>
            ))}
          </div>
        </div>

        {/* Split Detail */}
        {splitMethod === 'equal' && parsedAmount > 0 && participantIds.length > 0 && (
          <EqualPreview amount={parsedAmount} count={participantIds.length} />
        )}
        {splitMethod === 'amount' && parsedAmount > 0 && participantIds.length > 0 && (
          <AmountEditor
            totalAmount={parsedAmount}
            participantIds={participantIds}
            members={members}
            overrides={amountOverrides}
            onChange={setAmountOverrides}
          />
        )}
        {splitMethod === 'ratio' && parsedAmount > 0 && participantIds.length > 0 && (
          <RatioEditor
            totalAmount={parsedAmount}
            participantIds={participantIds}
            members={members}
            overrides={ratioOverrides}
            onChange={setRatioOverrides}
          />
        )}

        {error && <div className="error-text" style={{ marginBottom: 16 }}>{error}</div>}

        <button className="btn btn-primary" disabled={!isValid} onClick={handleSubmit}>
          {isEdit ? '更新する' : '追加する'}
        </button>

        {isEdit && (
          <div style={{ textAlign: 'center', marginTop: 16 }}>
            <button className="btn-danger-text" onClick={handleDelete}>
              このお会計を削除
            </button>
          </div>
        )}
      </div>
    </>
  );
}

// === Equal Preview ===

function EqualPreview({ amount, count }: { amount: number; count: number }) {
  const { perPerson } = calculateEqualSplit(amount, count);
  return (
    <div className="preview-text">
      {count}人で均等: 1人あたり <span className="preview-highlight">{formatCurrency(perPerson)}</span>
    </div>
  );
}

// === Amount Editor ===

function AmountEditor({
  totalAmount,
  participantIds,
  members,
  overrides,
  onChange,
}: {
  totalAmount: number;
  participantIds: string[];
  members: { id: string; name: string }[];
  overrides: AmountOverride[];
  onChange: (o: AmountOverride[]) => void;
}) {
  const nameMap = new Map(members.map((m) => [m.id, m.name]));
  const overrideMap = new Map(overrides.map((o) => [o.memberId, o.amount]));
  const fixedTotal = overrides.reduce((sum, o) => sum + o.amount, 0);
  const remaining = totalAmount - fixedTotal;
  const unfixedCount = participantIds.filter((id) => !overrideMap.has(id)).length;
  const perUnfixed = unfixedCount > 0 ? Math.floor(remaining / unfixedCount) : 0;
  const exceeded = remaining < 0;

  const handleChange = (memberId: string, value: string) => {
    const num = parseInt(value) || 0;
    if (num === 0 && value === '') {
      onChange(overrides.filter((o) => o.memberId !== memberId));
    } else {
      const exists = overrides.find((o) => o.memberId === memberId);
      if (exists) {
        onChange(overrides.map((o) => (o.memberId === memberId ? { ...o, amount: num } : o)));
      } else {
        onChange([...overrides, { memberId, amount: num }]);
      }
    }
  };

  return (
    <div>
      {participantIds.map((id) => (
        <div className="amount-row" key={id}>
          <span className="amount-name">{nameMap.get(id)}</span>
          <input
            className="amount-input"
            value={overrideMap.has(id) ? overrideMap.get(id)!.toString() : ''}
            onChange={(e) => handleChange(id, e.target.value.replace(/[^0-9]/g, ''))}
            inputMode="numeric"
            placeholder={perUnfixed.toString()}
          />
        </div>
      ))}
      <div className={`remaining ${exceeded ? 'remaining--error' : ''}`}>
        {exceeded
          ? `合計が${formatCurrency(-remaining)}超過しています`
          : `残り ${formatCurrency(remaining)}（${unfixedCount}人で均等: 1人 ${formatCurrency(perUnfixed)}）`}
      </div>
    </div>
  );
}

// === Ratio Editor ===

function RatioEditor({
  totalAmount,
  participantIds,
  members,
  overrides,
  onChange,
}: {
  totalAmount: number;
  participantIds: string[];
  members: { id: string; name: string }[];
  overrides: RatioOverride[];
  onChange: (o: RatioOverride[]) => void;
}) {
  const nameMap = new Map(members.map((m) => [m.id, m.name]));
  const ratioMap = new Map(overrides.map((o) => [o.memberId, o.ratio]));
  const ratios = participantIds.map((id) => ratioMap.get(id) ?? 1);
  const ratioSum = ratios.reduce((a, b) => a + b, 0);

  const handleChange = (memberId: string, ratio: number) => {
    if (ratio <= 0) ratio = 0.5;
    onChange(overrides.map((o) => (o.memberId === memberId ? { ...o, ratio } : o)));
  };

  return (
    <div>
      {participantIds.map((id, i) => {
        const ratio = ratios[i];
        const share = Math.floor((totalAmount / ratioSum) * ratio);
        return (
          <div className="ratio-row" key={id}>
            <span className="ratio-name">{nameMap.get(id)}</span>
            <div className="ratio-controls">
              <button className="ratio-btn" onClick={() => handleChange(id, ratio - 0.5)}>−</button>
              <input
                className="ratio-value"
                value={ratio}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  if (!isNaN(v) && v > 0) handleChange(id, v);
                }}
                inputMode="decimal"
              />
              <button className="ratio-btn" onClick={() => handleChange(id, ratio + 0.5)}>+</button>
            </div>
            <span className="ratio-result">{formatCurrency(share)}</span>
          </div>
        );
      })}
    </div>
  );
}
