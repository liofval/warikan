import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useAppContext } from '../components/AppContext';
import { useMembers } from '../hooks/useMembers';
import { useExpenses } from '../hooks/useExpenses';
import { formatCurrency } from '../lib/format';
import { clear } from '../lib/storage';

export default function TopPage() {
  const { state, dispatch } = useAppContext();
  const { members, addMember, updateMember, deleteMember, canDeleteMember } = useMembers(state, dispatch);
  const { expenses, deleteExpense } = useExpenses(state, dispatch);
  const navigate = useNavigate();

  const canSettle = members.length >= 2 && expenses.length >= 1;

  const handleReset = () => {
    if (window.confirm('全てのデータを削除しますか？この操作は取り消せません。')) {
      clear();
      dispatch({ type: 'RESET' });
    }
  };

  return (
    <>
      <header className="header">
        <span className="header-logo">warikan</span>
        <button className="header-action header-action--danger" onClick={handleReset}>
          リセット
        </button>
      </header>
      <div className="page">
        <MemberSection
          members={members}
          addMember={addMember}
          updateMember={updateMember}
          deleteMember={deleteMember}
          canDeleteMember={canDeleteMember}
        />
        <ExpenseSection
          expenses={expenses}
          members={members}
          deleteExpense={deleteExpense}
          onAdd={() => navigate('/expense/new')}
          onEdit={(id) => navigate(`/expense/${id}`)}
        />
      </div>
      <div className="sticky-bottom">
        <button
          className="btn btn-primary"
          disabled={!canSettle}
          onClick={() => navigate('/result')}
        >
          精算する
        </button>
      </div>
    </>
  );
}

// === Member Section ===

function MemberSection({
  members,
  addMember,
  updateMember,
  deleteMember,
  canDeleteMember,
}: {
  members: { id: string; name: string }[];
  addMember: (name: string) => { ok: boolean; error?: { message: string } };
  updateMember: (id: string, name: string) => { ok: boolean; error?: { message: string } };
  deleteMember: (id: string) => boolean;
  canDeleteMember: (id: string) => boolean;
}) {
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const editRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isAdding && inputRef.current) inputRef.current.focus();
  }, [isAdding]);

  useEffect(() => {
    if (editId && editRef.current) editRef.current.focus();
  }, [editId]);

  // Auto-open add input on first visit with no members
  useEffect(() => {
    if (members.length === 0) setIsAdding(true);
  }, [members.length]);

  const handleAdd = () => {
    const result = addMember(newName);
    if (result.ok) {
      setNewName('');
      setError('');
      // Keep adding mode open for continuous input
    } else {
      setError((result as { ok: false; error: { message: string } }).error.message);
    }
  };

  const handleEdit = (id: string) => {
    const result = updateMember(id, editName);
    if (result.ok) {
      setEditId(null);
      setError('');
    } else {
      setError((result as { ok: false; error: { message: string } }).error.message);
    }
  };

  return (
    <section className="section">
      <div className="section-title">メンバー</div>
      <div className="card">
        {members.map((m) => (
          <div className="member-item" key={m.id}>
            {editId === m.id ? (
              <>
                <input
                  ref={editRef}
                  className="member-input"
                  value={editName}
                  onChange={(e) => { setEditName(e.target.value); setError(''); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleEdit(m.id); }}
                  onBlur={() => handleEdit(m.id)}
                />
              </>
            ) : (
              <>
                <span className="member-name">{m.name}</span>
                <button
                  className="member-btn"
                  onClick={() => { setEditId(m.id); setEditName(m.name); setError(''); }}
                >✏️</button>
                <button
                  className={`member-btn ${!canDeleteMember(m.id) ? 'member-btn--disabled' : ''}`}
                  onClick={() => canDeleteMember(m.id) && deleteMember(m.id)}
                  disabled={!canDeleteMember(m.id)}
                >✕</button>
              </>
            )}
          </div>
        ))}
        {isAdding && (
          <div className="member-item">
            <input
              ref={inputRef}
              className="member-input"
              value={newName}
              placeholder="名前を入力"
              onChange={(e) => { setNewName(e.target.value); setError(''); }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAdd();
                if (e.key === 'Escape') { setIsAdding(false); setNewName(''); setError(''); }
              }}
              onBlur={() => {
                if (newName.trim()) handleAdd();
                else { setIsAdding(false); setNewName(''); setError(''); }
              }}
            />
          </div>
        )}
        {error && <div className="error-text" style={{ padding: '4px 16px 8px' }}>{error}</div>}
      </div>
      <button
        className="btn btn-outline"
        style={{ marginTop: 8 }}
        onClick={() => { setIsAdding(true); setError(''); }}
      >
        + メンバーを追加
      </button>
    </section>
  );
}

// === Expense Section ===

function ExpenseSection({
  expenses,
  members,
  deleteExpense,
  onAdd,
  onEdit,
}: {
  expenses: { id: string; label: string; amount: number; payerId: string; participantIds: string[] }[];
  members: { id: string; name: string }[];
  deleteExpense: (id: string) => void;
  onAdd: () => void;
  onEdit: (id: string) => void;
}) {
  const nameMap = new Map(members.map((m) => [m.id, m.name]));
  const [swipedId, setSwipedId] = useState<string | null>(null);

  return (
    <section className="section">
      <div className="section-title">お会計</div>
      {expenses.length === 0 ? (
        <div className="empty-state">お会計を追加してください</div>
      ) : (
        <div className="card">
          {expenses.map((e) => (
            <div key={e.id} style={{ position: 'relative', overflow: 'hidden' }}>
              <div
                className="expense-card"
                onClick={() => swipedId === e.id ? setSwipedId(null) : onEdit(e.id)}
                onContextMenu={(ev) => { ev.preventDefault(); setSwipedId(swipedId === e.id ? null : e.id); }}
              >
                <div className="expense-header">
                  <span className="expense-label">{e.label}</span>
                  <span className="expense-amount">{formatCurrency(e.amount)}</span>
                </div>
                <div className="expense-sub">
                  {nameMap.get(e.payerId) ?? ''}が立替 / {e.participantIds.length}人
                </div>
              </div>
              {swipedId === e.id && (
                <div style={{
                  position: 'absolute', right: 0, top: 0, bottom: 0,
                  display: 'flex', alignItems: 'center', paddingRight: 12,
                }}>
                  <button
                    className="btn-danger-text"
                    onClick={() => { if (window.confirm('このお会計を削除しますか？')) { deleteExpense(e.id); setSwipedId(null); } }}
                  >削除</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <button className="btn btn-outline" style={{ marginTop: 8 }} onClick={onAdd}>
        + お会計を追加
      </button>
    </section>
  );
}
