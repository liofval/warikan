import { useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router';
import { decodeShareURL } from '../lib/sharing';
import { useSettlement } from '../hooks/useSettlement';
import { useToast } from '../components/Toast';
import { formatCurrency, formatBalance } from '../lib/format';
import type { Settlement, MemberBalance, ExpenseBreakdown } from '../types';

export default function SharedViewPage() {
  const [searchParams] = useSearchParams();
  const dataParam = searchParams.get('data') ?? '';
  const toast = useToast();

  const decoded = useMemo(() => decodeShareURL(dataParam), [dataParam]);

  if (!decoded.ok) {
    return (
      <>
        <header className="header">
          <span className="header-logo">warikan</span>
        </header>
        <div className="page">
          <div className="empty-state" style={{ paddingTop: 80 }}>
            <p style={{ fontSize: 16, marginBottom: 16 }}>データが読み込めませんでした</p>
            <Link to="/" style={{ color: 'var(--color-primary)', fontWeight: 600 }}>
              自分も使ってみる →
            </Link>
          </div>
        </div>
      </>
    );
  }

  return <SharedViewContent state={decoded.value} toast={toast} />;
}

function SharedViewContent({ state, toast }: { state: { members: { id: string; name: string }[]; expenses: any[] }; toast: (msg: string) => void }) {
  const { settlements, balances, breakdowns } = useSettlement(state.members, state.expenses);
  const [openId, setOpenId] = useState<string | null>(null);

  const handleCopy = async (amount: number) => {
    await navigator.clipboard.writeText(amount.toString());
    toast(`${formatCurrency(amount)} をコピーしました`);
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'warikan 精算結果', url });
        return;
      } catch { /* cancelled */ }
    }
    await navigator.clipboard.writeText(url);
    toast('URLをコピーしました');
  };

  return (
    <>
      <header className="header">
        <span className="header-logo">warikan</span>
        <span className="header-title" style={{ fontSize: 14, color: 'var(--color-sub)' }}>精算結果</span>
      </header>
      <div className="page">
        <div className="shared-banner">
          <Link to="/">自分も使ってみる →</Link>
        </div>

        {/* Settlements */}
        <section className="section">
          <div className="section-title">精算</div>
          <div className="card">
            {settlements.map((s: Settlement, i: number) => (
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
        </section>

        {/* Breakdowns */}
        <section className="section">
          <div className="section-title">内訳</div>
          <div className="card">
            {breakdowns.map((b: ExpenseBreakdown) => (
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

        {/* Balances */}
        <section className="section">
          <div className="section-title">メンバー別サマリー</div>
          <div className="card">
            {balances.map((b: MemberBalance) => (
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

        <button className="btn btn-primary" onClick={handleShare}>
          結果を共有する
        </button>
      </div>
    </>
  );
}
