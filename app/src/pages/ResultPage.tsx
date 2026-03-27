import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAppContext } from '../components/AppContext';
import { useSettlement } from '../hooks/useSettlement';
import { useToast } from '../components/Toast';
import { formatCurrency, formatBalance } from '../lib/format';
import { encodeShareURL } from '../lib/sharing';
import type { Settlement, MemberBalance, ExpenseBreakdown } from '../types';

export default function ResultPage() {
  const navigate = useNavigate();
  const { state } = useAppContext();
  const { settlements, balances, breakdowns } = useSettlement(state.members, state.expenses);
  const toast = useToast();

  const handleShare = async () => {
    const baseURL = window.location.origin + window.location.pathname;
    const result = encodeShareURL(state, baseURL);
    if (!result.ok) {
      toast(result.error.message);
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({ title: 'warikan 精算結果', url: result.value });
        return;
      } catch { /* user cancelled */ }
    }
    await navigator.clipboard.writeText(result.value);
    toast('URLをコピーしました');
  };

  return (
    <>
      <header className="header">
        <button className="header-back" onClick={() => navigate('/')}>
          ← 戻る
        </button>
        <span className="header-title">精算結果</span>
        <span style={{ width: 48 }} />
      </header>
      <div className="page">
        <SettlementSection settlements={settlements} toast={toast} />
        <BreakdownSection breakdowns={breakdowns} />
        <BalanceSection balances={balances} />
        <button className="btn btn-primary" onClick={handleShare} style={{ marginTop: 8 }}>
          結果を共有する
        </button>
      </div>
    </>
  );
}

// === Settlement Section ===

function SettlementSection({ settlements, toast }: { settlements: Settlement[]; toast: (msg: string) => void }) {
  const handleCopy = async (amount: number) => {
    await navigator.clipboard.writeText(amount.toString());
    toast(`${formatCurrency(amount)} をコピーしました`);
  };

  return (
    <section className="section">
      <div className="section-title">精算</div>
      {settlements.length === 0 ? (
        <div className="empty-state">精算は不要です</div>
      ) : (
        <div className="card">
          {settlements.map((s, i) => (
            <div className="settlement-card" key={i}>
              <div className="settlement-direction">
                <span>{s.fromName}</span>
                <span className="settlement-arrow">→</span>
                <span>{s.toName}</span>
              </div>
              <div className="settlement-amount" onClick={() => handleCopy(s.amount)}>
                {formatCurrency(s.amount)}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// === Breakdown Section ===

function BreakdownSection({ breakdowns }: { breakdowns: ExpenseBreakdown[] }) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <section className="section">
      <div className="section-title">内訳</div>
      <div className="card">
        {breakdowns.map((b) => (
          <div key={b.expenseId}>
            <div
              className="accordion-header"
              onClick={() => setOpenId(openId === b.expenseId ? null : b.expenseId)}
            >
              <div>
                <span style={{ fontWeight: 500 }}>{b.label}</span>
                <span style={{ marginLeft: 12, color: 'var(--color-sub)' }}>{formatCurrency(b.amount)}</span>
              </div>
              <span className={`accordion-chevron ${openId === b.expenseId ? 'accordion-chevron--open' : ''}`}>
                ▶
              </span>
            </div>
            {openId === b.expenseId && (
              <div className="accordion-body">
                {b.shares.map((s) => (
                  <div className="accordion-share" key={s.memberId}>
                    <span>{s.memberName}</span>
                    <span>{formatCurrency(s.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

// === Balance Section ===

function BalanceSection({ balances }: { balances: MemberBalance[] }) {
  return (
    <section className="section">
      <div className="section-title">メンバー別サマリー</div>
      <div className="card">
        {balances.map((b) => (
          <div className="balance-row" key={b.memberId}>
            <span>{b.memberName}</span>
            <span className={
              b.balance > 0 ? 'balance-positive' :
              b.balance < 0 ? 'balance-negative' : 'balance-zero'
            }>
              {formatBalance(b.balance)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
