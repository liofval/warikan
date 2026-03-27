# warikan データ項目一覧

---

## 1. エンティティ関連図

```
┌──────────┐       ┌──────────────┐
│  Member  │◄──┐   │   Expense    │
│  メンバー │   │   │  お会計       │
└──────────┘   │   ├──────────────┤
               ├───┤ payerId      │  ※1人
               │   ├──────────────┤
               └───┤ participants │  ※複数人
                   ├──────────────┤
                   │ splitMethod  │──┐
                   └──────────────┘  │
                                     │
               ┌─────────────────────┘
               │
       ┌───────┴────────┐
       │  SplitDetail   │
       │  配分詳細        │
       ├────────────────┤
       │ 均等割り         │  → 追加データなし
       │ 金額指定         │  → AmountOverride[]
       │ 倍率指定         │  → RatioOverride[]
       └────────────────┘
```

---

## 2. データモデル

### 2.1 AppState（アプリ全体の状態）

LocalStorageに保存されるトップレベルのデータ構造。

| # | 項目名 | 論理名 | 型 | 必須 | 説明 |
|---|---|---|---|---|---|
| 1 | members | メンバーリスト | Member[] | Yes | 登録済み全メンバー |
| 2 | expenses | お会計リスト | Expense[] | Yes | 登録済み全お会計 |

---

### 2.2 Member（メンバー）

| # | 項目名 | 論理名 | 型 | 必須 | 制約 | 説明 |
|---|---|---|---|---|---|---|
| 1 | id | メンバーID | string | Yes | 一意、UUID v4 | メンバーを一意に識別するID |
| 2 | name | メンバー名 | string | Yes | 1文字以上、メンバー間で重複不可 | 表示用のメンバー名 |

---

### 2.3 Expense（お会計）

| # | 項目名 | 論理名 | 型 | 必須 | 制約 | 説明 |
|---|---|---|---|---|---|---|
| 1 | id | お会計ID | string | Yes | 一意、UUID v4 | お会計を一意に識別するID |
| 2 | label | お会計名 | string | No | - | 任意の表示名。未入力時は「お会計N」を自動生成 |
| 3 | amount | 金額 | number | Yes | 1以上の整数 | お会計の総額（円） |
| 4 | payerId | 支払者ID | string | Yes | Member.idへの参照 | 立替した人のメンバーID |
| 5 | participantIds | 関わった人ID配列 | string[] | Yes | 1人以上、各要素はMember.idへの参照 | このお会計に関わったメンバーのID配列 |
| 6 | splitMethod | 配分方式 | SplitMethod | Yes | "equal" / "amount" / "ratio" | 配分の計算方式 |
| 7 | amountOverrides | 金額指定詳細 | AmountOverride[] | No | splitMethod="amount"時のみ使用 | 金額を個別指定したメンバーのリスト |
| 8 | ratioOverrides | 倍率指定詳細 | RatioOverride[] | No | splitMethod="ratio"時のみ使用 | 倍率を個別指定したメンバーのリスト |

---

### 2.4 SplitMethod（配分方式）

| 値 | 論理名 | 説明 |
|---|---|---|
| `"equal"` | 均等割り | 関わった人全員で均等に分割 |
| `"amount"` | 金額指定 | 一部メンバーの負担額を固定し、残りを均等割り |
| `"ratio"` | 倍率指定 | メンバーごとの倍率に応じて按分 |

---

### 2.5 AmountOverride（金額指定の個別設定）

splitMethod="amount" 時に使用。金額を手動変更したメンバーのみ格納する。

| # | 項目名 | 論理名 | 型 | 必須 | 制約 | 説明 |
|---|---|---|---|---|---|---|
| 1 | memberId | メンバーID | string | Yes | Member.idへの参照、participantIdsに含まれること | 金額を指定するメンバー |
| 2 | amount | 指定金額 | number | Yes | 0以上の整数 | そのメンバーの負担額（円） |

---

### 2.6 RatioOverride（倍率指定の個別設定）

splitMethod="ratio" 時に使用。全participantsについて格納する。

| # | 項目名 | 論理名 | 型 | 必須 | 制約 | 説明 |
|---|---|---|---|---|---|---|
| 1 | memberId | メンバーID | string | Yes | Member.idへの参照、participantIdsに含まれること | 倍率を指定するメンバー |
| 2 | ratio | 倍率 | number | Yes | 0より大きい数値（小数可） | そのメンバーの負担倍率（デフォルト: 1） |

---

## 3. 算出データ（非永続化）

精算計算の結果として算出されるデータ。画面表示に使用するが、LocalStorageには保存しない。

### 3.1 MemberBalance（メンバー別収支）

| # | 項目名 | 論理名 | 型 | 説明 |
|---|---|---|---|---|
| 1 | memberId | メンバーID | string | 対象メンバーのID |
| 2 | memberName | メンバー名 | string | 表示用の名前 |
| 3 | totalPaid | 立替総額 | number | 支払者として立替えた合計金額 |
| 4 | totalOwed | 負担総額 | number | 関わった人として負担する合計金額 |
| 5 | balance | 収支 | number | totalPaid - totalOwed（正=受取、負=支払） |

### 3.2 Settlement（精算送金）

| # | 項目名 | 論理名 | 型 | 説明 |
|---|---|---|---|---|
| 1 | fromId | 支払元ID | string | 送金するメンバーのID |
| 2 | fromName | 支払元名 | string | 表示用の名前 |
| 3 | toId | 受取先ID | string | 受け取るメンバーのID |
| 4 | toName | 受取先名 | string | 表示用の名前 |
| 5 | amount | 送金額 | number | 送金する金額（円、1円単位） |

### 3.3 ExpenseBreakdown（お会計別内訳）

| # | 項目名 | 論理名 | 型 | 説明 |
|---|---|---|---|---|
| 1 | expenseId | お会計ID | string | 対象お会計のID |
| 2 | label | お会計名 | string | 表示用のお会計名 |
| 3 | amount | 合計金額 | number | お会計の総額 |
| 4 | payerName | 支払者名 | string | 立替者の名前 |
| 5 | shares | メンバー別負担額 | MemberShare[] | 各メンバーの負担額リスト |

### 3.4 MemberShare（メンバー別負担額）

| # | 項目名 | 論理名 | 型 | 説明 |
|---|---|---|---|---|
| 1 | memberId | メンバーID | string | 対象メンバーのID |
| 2 | memberName | メンバー名 | string | 表示用の名前 |
| 3 | amount | 負担額 | number | そのお会計でのメンバーの負担額（円） |

---

## 4. URL共有データ（シリアライズ形式）

URL共有時に `data` クエリパラメータに埋め込むデータ構造。サイズ削減のためキー名を短縮する。

### 4.1 SharedData

| # | 短縮キー | 元の項目 | 型 | 説明 |
|---|---|---|---|---|
| 1 | `m` | members | string[] | メンバー名の配列（インデックスがIDの代わり） |
| 2 | `e` | expenses | SharedExpense[] | お会計データの配列 |

### 4.2 SharedExpense

| # | 短縮キー | 元の項目 | 型 | 説明 |
|---|---|---|---|---|
| 1 | `l` | label | string | お会計名 |
| 2 | `a` | amount | number | 金額 |
| 3 | `p` | payerId | number | 支払者のインデックス（members配列の添字） |
| 4 | `i` | participantIds | number[] | 関わった人のインデックス配列 |
| 5 | `s` | splitMethod | string | "e" / "a" / "r"（equal / amount / ratio の短縮） |
| 6 | `ao` | amountOverrides | [number, number][] | [メンバーインデックス, 金額]のペア配列 |
| 7 | `ro` | ratioOverrides | [number, number][] | [メンバーインデックス, 倍率]のペア配列 |

### 4.3 エンコード・デコード仕様

| 処理 | 仕様 |
|---|---|
| エンコード | SharedData → `JSON.stringify()` → `btoa()` (Base64) → URLクエリパラメータ `data` に格納 |
| デコード | URLから `data` パラメータ取得 → `atob()` → `JSON.parse()` → SharedData |
| URL長制限 | エンコード後のURL全体が2,000文字以内 |
| エラー | デコード失敗 or バリデーション不正 → エラー画面表示 |

---

## 5. LocalStorage仕様

| 項目 | 仕様 |
|---|---|
| キー名 | `warikan-data` |
| 値の形式 | JSON文字列（AppStateをシリアライズ） |
| 保存タイミング | メンバー追加/編集/削除、お会計追加/編集/削除の各操作直後 |
| 読込タイミング | ページ読み込み時（アプリ初期化時） |
| データ不在時 | 初期状態（`{ members: [], expenses: [] }`）で起動 |
| パース失敗時 | 初期状態で起動（破損データは上書きされる） |
| 削除 | データリセット時に `localStorage.removeItem('warikan-data')` |

---

## 6. TypeScript型定義（参考）

```typescript
// --- 永続化データ ---

type SplitMethod = 'equal' | 'amount' | 'ratio';

interface Member {
  id: string;
  name: string;
}

interface AmountOverride {
  memberId: string;
  amount: number;
}

interface RatioOverride {
  memberId: string;
  ratio: number;
}

interface Expense {
  id: string;
  label: string;
  amount: number;
  payerId: string;
  participantIds: string[];
  splitMethod: SplitMethod;
  amountOverrides?: AmountOverride[];
  ratioOverrides?: RatioOverride[];
}

interface AppState {
  members: Member[];
  expenses: Expense[];
}

// --- 算出データ ---

interface MemberBalance {
  memberId: string;
  memberName: string;
  totalPaid: number;
  totalOwed: number;
  balance: number;
}

interface Settlement {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;
}

interface MemberShare {
  memberId: string;
  memberName: string;
  amount: number;
}

interface ExpenseBreakdown {
  expenseId: string;
  label: string;
  amount: number;
  payerName: string;
  shares: MemberShare[];
}

// --- URL共有データ ---

interface SharedExpense {
  l: string;
  a: number;
  p: number;
  i: number[];
  s: 'e' | 'a' | 'r';
  ao?: [number, number][];
  ro?: [number, number][];
}

interface SharedData {
  m: string[];
  e: SharedExpense[];
}
```
