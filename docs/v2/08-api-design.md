# 08. API設計書

本アプリはサーバーレス（クライアント完結）構成のため、本書では内部モジュールの公開インターフェース（関数・Hooks・ユーティリティ）を定義する。

---

## 8.1 モジュール構成図

```mermaid
graph TB
    subgraph Pages["Pages（ページコンポーネント）"]
        P1[TopPage]
        P2[ExpenseNewPage]
        P3[ExpenseEditPage]
        P4[ResultPage]
        P5[SharedViewPage]
    end

    subgraph Hooks["Hooks（状態管理）"]
        H1[useAppState]
        H2[useMembers]
        H3[useExpenses]
        H4[useSettlement]
    end

    subgraph Logic["Logic（計算ロジック）"]
        L1[splitCalculator]
        L2[settlementCalculator]
    end

    subgraph Lib["Lib（ユーティリティ）"]
        U1[storage]
        U2[sharing]
        U3[validation]
        U4[format]
    end

    P1 --> H2
    P1 --> H3
    P2 --> H3
    P3 --> H3
    P4 --> H4
    P5 --> U2

    H1 --> U1
    H2 --> H1
    H3 --> H1
    H4 --> L1
    H4 --> L2

    P4 --> U2
    L1 --> U3
```

---

## 8.2 モジュール一覧

| モジュール | パス | 責務 |
|---|---|---|
| `useAppState` | `hooks/useAppState.ts` | アプリ全体の状態管理・LocalStorage同期 |
| `useMembers` | `hooks/useMembers.ts` | メンバーCRUD操作 |
| `useExpenses` | `hooks/useExpenses.ts` | お会計CRUD操作 |
| `useSettlement` | `hooks/useSettlement.ts` | 精算計算の実行・結果保持 |
| `splitCalculator` | `logic/splitCalculator.ts` | 配分方式ごとの負担額計算 |
| `settlementCalculator` | `logic/settlementCalculator.ts` | 収支計算・送金最小化 |
| `storage` | `lib/storage.ts` | LocalStorageの読み書き |
| `sharing` | `lib/sharing.ts` | URL共有のエンコード・デコード |
| `validation` | `lib/validation.ts` | バリデーションルール |
| `format` | `lib/format.ts` | 表示フォーマット |

---

## 8.3 Hooks API

### 8.3.1 useAppState

アプリ全体の状態を管理し、LocalStorageとの同期を担う。他のHooksの基盤。

```mermaid
flowchart LR
    LS[LocalStorage] <-->|読込/保存| H[useAppState]
    H --> S["state: AppState"]
    H --> D["dispatch(action)"]
```

```typescript
function useAppState(): {
  state: AppState;
  dispatch: (action: AppAction) => void;
}
```

**AppAction 一覧:**

| アクション | ペイロード | 説明 |
|---|---|---|
| `ADD_MEMBER` | `{ name: string }` | メンバー追加（ID自動生成） |
| `UPDATE_MEMBER` | `{ id: string, name: string }` | メンバー名更新 |
| `DELETE_MEMBER` | `{ id: string }` | メンバー削除 |
| `ADD_EXPENSE` | `{ expense: Omit<Expense, 'id'> }` | お会計追加（ID自動生成） |
| `UPDATE_EXPENSE` | `{ expense: Expense }` | お会計更新 |
| `DELETE_EXPENSE` | `{ id: string }` | お会計削除 |
| `RESET` | なし | 全データ初期化 |

**副作用:**
- 全てのdispatch後、`storage.save(newState)` を自動実行
- 初期化時に `storage.load()` からstate復元

---

### 8.3.2 useMembers

メンバー管理のCRUD操作を提供する。

```typescript
function useMembers(): {
  members: Member[];
  addMember: (name: string) => Result<Member, ValidationError>;
  updateMember: (id: string, name: string) => Result<Member, ValidationError>;
  deleteMember: (id: string) => Result<void, DeletionError>;
  canDeleteMember: (id: string) => boolean;
}
```

| メソッド | 引数 | 戻り値 | 説明 |
|---|---|---|---|
| `addMember` | `name: string` | `Result<Member, ValidationError>` | バリデーション → 追加。エラー時はValidationError |
| `updateMember` | `id: string, name: string` | `Result<Member, ValidationError>` | バリデーション → 更新 |
| `deleteMember` | `id: string` | `Result<void, DeletionError>` | 使用中チェック → 削除 |
| `canDeleteMember` | `id: string` | `boolean` | お会計で未使用ならtrue |

**バリデーションルール:**

```mermaid
flowchart TD
    A[name] --> B{空文字?}
    B -- Yes --> E1["Err: EMPTY_NAME"]
    B -- No --> C{重複?}
    C -- Yes --> E2["Err: DUPLICATE_NAME"]
    C -- No --> D["Ok: Member"]
```

---

### 8.3.3 useExpenses

お会計のCRUD操作を提供する。

```typescript
function useExpenses(): {
  expenses: Expense[];
  addExpense: (input: ExpenseInput) => Result<Expense, ValidationError>;
  updateExpense: (id: string, input: ExpenseInput) => Result<Expense, ValidationError>;
  deleteExpense: (id: string) => void;
  getExpense: (id: string) => Expense | undefined;
}
```

**ExpenseInput 型:**

```typescript
interface ExpenseInput {
  label?: string;
  amount: number;
  payerId: string;
  participantIds: string[];
  splitMethod: SplitMethod;
  amountOverrides?: AmountOverride[];
  ratioOverrides?: RatioOverride[];
}
```

| メソッド | 説明 |
|---|---|
| `addExpense` | バリデーション → ID生成 → ラベル自動補完 → 追加 |
| `updateExpense` | バリデーション → 上書き更新 |
| `deleteExpense` | リストから削除 |
| `getExpense` | IDでお会計を1件取得 |

**バリデーションルール:**

```mermaid
flowchart TD
    A[ExpenseInput] --> B{"amount ≥ 1?"}
    B -- No --> E1["Err: INVALID_AMOUNT"]
    B -- Yes --> C{payerId有効?}
    C -- No --> E2["Err: INVALID_PAYER"]
    C -- Yes --> D{"participantIds.length ≥ 1?"}
    D -- No --> E3["Err: NO_PARTICIPANTS"]
    D -- Yes --> F{配分方式別チェック}
    F --> |amount| G{"指定金額合計 ≤ 総額?"}
    G -- No --> E4["Err: AMOUNT_EXCEEDED"]
    G -- Yes --> OK["Ok: Expense"]
    F --> |ratio| H{"全倍率 > 0?"}
    H -- No --> E5["Err: INVALID_RATIO"]
    H -- Yes --> OK
    F --> |equal| OK
```

---

### 8.3.4 useSettlement

精算計算を実行し結果を返す。

```typescript
function useSettlement(
  members: Member[],
  expenses: Expense[]
): {
  settlements: Settlement[];
  balances: MemberBalance[];
  breakdowns: ExpenseBreakdown[];
}
```

| プロパティ | 型 | 説明 |
|---|---|---|
| `settlements` | `Settlement[]` | 最適化された送金リスト（金額降順） |
| `balances` | `MemberBalance[]` | メンバー別収支 |
| `breakdowns` | `ExpenseBreakdown[]` | お会計別内訳 |

**内部処理フロー:**

```mermaid
flowchart TD
    A["members, expenses"] --> B["splitCalculator.calculateShares()"]
    B --> C[ExpenseBreakdown[]]
    C --> D["settlementCalculator.calculateBalances()"]
    D --> E[MemberBalance[]]
    E --> F["settlementCalculator.minimizeTransfers()"]
    F --> G[Settlement[]]
```

---

## 8.4 Logic API

### 8.4.1 splitCalculator — 配分計算

```typescript
// お会計1件の各メンバー負担額を計算
function calculateShares(expense: Expense, members: Member[]): MemberShare[];

// 均等割り計算
function calculateEqualSplit(amount: number, participantCount: number): {
  perPerson: number;
  remainder: number;
};

// 金額指定計算
function calculateAmountSplit(
  totalAmount: number,
  participantIds: string[],
  overrides: AmountOverride[]
): MemberShare[];

// 倍率指定計算
function calculateRatioSplit(
  totalAmount: number,
  participantIds: string[],
  overrides: RatioOverride[]
): MemberShare[];
```

#### calculateShares

| 項目 | 内容 |
|---|---|
| 引数 | `expense: Expense` — お会計データ, `members: Member[]` — メンバーリスト |
| 戻り値 | `MemberShare[]` — 各メンバーの負担額 |
| 処理 | splitMethodに応じてequal/amount/ratio計算を振り分け |

#### calculateEqualSplit

| 項目 | 内容 |
|---|---|
| 引数 | `amount: number` — 総額, `participantCount: number` — 人数 |
| 戻り値 | `{ perPerson: number, remainder: number }` |
| 計算式 | `perPerson = floor(amount / participantCount)`, `remainder = amount - perPerson * participantCount` |
| 端数 | remainderは支払者が負担 |

#### calculateAmountSplit

| 項目 | 内容 |
|---|---|
| 引数 | 総額、参加者ID配列、金額オーバーライド配列 |
| 戻り値 | `MemberShare[]` |
| 処理 | 固定メンバーの合計算出 → 残額を未固定メンバーでequalSplit |
| エラー | 固定合計 > 総額 → `AMOUNT_EXCEEDED` |

#### calculateRatioSplit

| 項目 | 内容 |
|---|---|
| 引数 | 総額、参加者ID配列、倍率オーバーライド配列 |
| 戻り値 | `MemberShare[]` |
| 計算式 | `share = floor(totalAmount / ratioSum * ratio)` |
| 端数 | `remainder = totalAmount - Σshares` → 支払者が負担 |

---

### 8.4.2 settlementCalculator — 精算計算

```typescript
// メンバー別収支を計算
function calculateBalances(
  members: Member[],
  breakdowns: ExpenseBreakdown[],
  expenses: Expense[]
): MemberBalance[];

// 送金回数を最小化
function minimizeTransfers(balances: MemberBalance[]): Settlement[];
```

#### calculateBalances

| 項目 | 内容 |
|---|---|
| 引数 | メンバーリスト、お会計別内訳、お会計リスト |
| 戻り値 | `MemberBalance[]` |
| 処理 | 各メンバーの立替総額・負担総額を集計 → 収支算出 |

#### minimizeTransfers

| 項目 | 内容 |
|---|---|
| 引数 | `MemberBalance[]` — 各メンバーの収支 |
| 戻り値 | `Settlement[]` — 最適化された送金リスト（金額降順） |
| アルゴリズム | 貪欲法 |

```mermaid
flowchart TD
    A[MemberBalance[]] --> B[債権者/債務者に分類]
    B --> C["債権者: balance降順ソート<br/>債務者: balance昇順ソート"]
    C --> D[最大の債権者と最大の債務者をペア]
    D --> E["送金額 = min(債権者残額, |債務者残額|)"]
    E --> F[Settlement を追加]
    F --> G[両者の残額を更新]
    G --> H{全員の残額 = 0?}
    H -- No --> D
    H -- Yes --> I["Settlement[] を金額降順ソート"]
```

---

## 8.5 Lib API

### 8.5.1 storage — LocalStorage管理

```typescript
// データの保存
function save(state: AppState): void;

// データの読み込み
function load(): AppState;

// データの削除
function clear(): void;
```

| 関数 | 説明 |
|---|---|
| `save` | `JSON.stringify(state)` → `localStorage.setItem('warikan-data', json)` |
| `load` | `localStorage.getItem` → JSONパース → 成功: AppState / 失敗: 初期状態 |
| `clear` | `localStorage.removeItem('warikan-data')` |

---

### 8.5.2 sharing — URL共有

```typescript
// AppStateからURL生成
function encodeShareURL(state: AppState): Result<string, ShareError>;

// URLからAppState復元
function decodeShareURL(dataParam: string): Result<AppState, ShareError>;
```

| 関数 | 説明 |
|---|---|
| `encodeShareURL` | AppState → SharedData変換 → JSON → Base64 → URL生成。2,000文字超過時はErr |
| `decodeShareURL` | Base64 → JSON → SharedData → AppState変換。パース失敗時はErr |

**エンコードフロー:**

```mermaid
flowchart LR
    A[AppState] --> B["toSharedData()<br/>メンバー→インデックス<br/>キー短縮"]
    B --> C[JSON.stringify]
    C --> D[btoa]
    D --> E{URL長 ≤ 2000?}
    E -- Yes --> F["Ok: URL文字列"]
    E -- No --> G["Err: URL_TOO_LONG"]
```

**デコードフロー:**

```mermaid
flowchart LR
    A["data param"] --> B[atob]
    B --> C{成功?}
    C -- No --> E1["Err: DECODE_FAILED"]
    C -- Yes --> D[JSON.parse]
    D --> F{有効なSharedData?}
    F -- No --> E2["Err: INVALID_DATA"]
    F -- Yes --> G["fromSharedData()<br/>インデックス→メンバー名復元"]
    G --> H["Ok: AppState"]
```

**内部変換関数:**

```typescript
// AppState → SharedData（圧縮）
function toSharedData(state: AppState): SharedData;

// SharedData → AppState（復元）
function fromSharedData(data: SharedData): AppState;
```

---

### 8.5.3 validation — バリデーション

```typescript
// メンバー名のバリデーション
function validateMemberName(
  name: string,
  existingNames: string[],
  excludeId?: string
): Result<string, ValidationError>;

// お会計入力のバリデーション
function validateExpenseInput(
  input: ExpenseInput,
  members: Member[]
): Result<ExpenseInput, ValidationError>;
```

**ValidationError 型:**

```typescript
type ValidationError = {
  code: ValidationErrorCode;
  message: string;
  field?: string;
};

type ValidationErrorCode =
  | 'EMPTY_NAME'
  | 'DUPLICATE_NAME'
  | 'INVALID_AMOUNT'
  | 'INVALID_PAYER'
  | 'NO_PARTICIPANTS'
  | 'AMOUNT_EXCEEDED'
  | 'INVALID_RATIO';
```

| エラーコード | メッセージ | 発生条件 |
|---|---|---|
| `EMPTY_NAME` | 名前を入力してください | メンバー名が空文字 |
| `DUPLICATE_NAME` | 同じ名前のメンバーがいます | メンバー名重複 |
| `INVALID_AMOUNT` | 金額を入力してください | 金額が1未満 or 非整数 |
| `INVALID_PAYER` | 支払った人を選択してください | 支払者未選択 or 存在しないID |
| `NO_PARTICIPANTS` | 関わった人を1人以上選択してください | 参加者0人 |
| `AMOUNT_EXCEEDED` | 合計が¥X超過しています | 金額指定の合計 > 総額 |
| `INVALID_RATIO` | 倍率は0より大きい値を指定してください | 倍率が0以下 |

---

### 8.5.4 format — 表示フォーマット

```typescript
// 金額フォーマット（3桁カンマ区切り + ¥記号）
function formatCurrency(amount: number): string;

// 符号付き金額フォーマット（収支表示用）
function formatBalance(balance: number): string;

// お会計ラベルの自動生成
function generateExpenseLabel(index: number): string;
```

| 関数 | 入力例 | 出力例 |
|---|---|---|
| `formatCurrency(15000)` | `15000` | `"¥15,000"` |
| `formatCurrency(0)` | `0` | `"¥0"` |
| `formatBalance(6000)` | `6000` | `"+¥6,000（受取）"` |
| `formatBalance(-3200)` | `-3200` | `"-¥3,200（支払）"` |
| `formatBalance(0)` | `0` | `"±¥0"` |
| `generateExpenseLabel(1)` | `1` | `"お会計1"` |

---

## 8.6 共通型定義

### 8.6.1 Result型

成功/失敗を型安全に扱うためのユーティリティ型。

```typescript
type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

// ヘルパー関数
function Ok<T>(value: T): Result<T, never>;
function Err<E>(error: E): Result<never, E>;
```

### 8.6.2 ShareError型

```typescript
type ShareError = {
  code: ShareErrorCode;
  message: string;
};

type ShareErrorCode =
  | 'URL_TOO_LONG'
  | 'DECODE_FAILED'
  | 'INVALID_DATA';
```

| エラーコード | メッセージ | 発生条件 |
|---|---|---|
| `URL_TOO_LONG` | データが大きすぎます | エンコード後のURL > 2,000文字 |
| `DECODE_FAILED` | データが読み込めませんでした | Base64デコード失敗 |
| `INVALID_DATA` | データが読み込めませんでした | JSONパース失敗 or 構造不正 |

### 8.6.3 DeletionError型

```typescript
type DeletionError = {
  code: 'MEMBER_IN_USE';
  message: string;
  usedInExpenseIds: string[];
};
```

---

## 8.7 モジュール依存関係

```mermaid
graph BT
    subgraph Lib
        storage
        sharing
        validation
        format
    end

    subgraph Logic
        splitCalculator
        settlementCalculator
    end

    subgraph Hooks
        useAppState
        useMembers
        useExpenses
        useSettlement
    end

    storage --> useAppState
    useAppState --> useMembers
    useAppState --> useExpenses
    validation --> useMembers
    validation --> useExpenses
    splitCalculator --> useSettlement
    settlementCalculator --> useSettlement
    sharing --> SharedViewPage
    sharing --> ResultPage
    format --> Pages

    style Lib fill:#f0fdf4,stroke:#16a34a
    style Logic fill:#ecfdf5,stroke:#059669
    style Hooks fill:#f0f9ff,stroke:#0284c7
```

**依存方向のルール:**
- `Lib` → 他モジュールに依存しない（純粋関数）
- `Logic` → `Lib` にのみ依存可能
- `Hooks` → `Logic` + `Lib` に依存可能
- `Pages` → `Hooks` + `Lib` に依存可能
