# 06. データ設計

## 6.1 エンティティ関連図

```mermaid
erDiagram
    AppState ||--o{ Member : contains
    AppState ||--o{ Expense : contains
    Expense }o--|| Member : "payerId (支払者)"
    Expense }o--o{ Member : "participantIds (関わった人)"
    Expense ||--o{ AmountOverride : "金額指定時"
    Expense ||--o{ RatioOverride : "倍率指定時"
    AmountOverride }o--|| Member : memberId
    RatioOverride }o--|| Member : memberId

    AppState {
        Member[] members
        Expense[] expenses
    }

    Member {
        string id PK "UUID v4"
        string name "メンバー名"
    }

    Expense {
        string id PK "UUID v4"
        string label "お会計名（任意）"
        number amount "金額（1以上の整数）"
        string payerId FK "支払者のMember.id"
        string[] participantIds FK "関わった人のMember.id配列"
        SplitMethod splitMethod "配分方式"
        AmountOverride[] amountOverrides "金額指定時のみ"
        RatioOverride[] ratioOverrides "倍率指定時のみ"
    }

    AmountOverride {
        string memberId FK "Member.id"
        number amount "指定金額（0以上の整数）"
    }

    RatioOverride {
        string memberId FK "Member.id"
        number ratio "倍率（0より大きい数値）"
    }
```

---

## 6.2 永続化データモデル

### 6.2.1 AppState

| # | 項目名 | 論理名 | 型 | 必須 | 説明 |
|---|---|---|---|---|---|
| 1 | members | メンバーリスト | Member[] | Yes | 登録済み全メンバー |
| 2 | expenses | お会計リスト | Expense[] | Yes | 登録済み全お会計 |

### 6.2.2 Member

| # | 項目名 | 論理名 | 型 | 必須 | 制約 | 説明 |
|---|---|---|---|---|---|---|
| 1 | id | メンバーID | string | Yes | 一意、UUID v4 | メンバーを一意に識別 |
| 2 | name | メンバー名 | string | Yes | 1文字以上、重複不可 | 表示用の名前 |

### 6.2.3 Expense

| # | 項目名 | 論理名 | 型 | 必須 | 制約 | 説明 |
|---|---|---|---|---|---|---|
| 1 | id | お会計ID | string | Yes | 一意、UUID v4 | お会計を一意に識別 |
| 2 | label | お会計名 | string | No | - | 未入力時「お会計N」自動生成 |
| 3 | amount | 金額 | number | Yes | 1以上の整数 | 総額（円） |
| 4 | payerId | 支払者ID | string | Yes | Member.id参照 | 立替した人 |
| 5 | participantIds | 関わった人 | string[] | Yes | 1人以上、Member.id参照 | 関わったメンバー |
| 6 | splitMethod | 配分方式 | SplitMethod | Yes | "equal"/"amount"/"ratio" | 計算方式 |
| 7 | amountOverrides | 金額指定詳細 | AmountOverride[] | No | splitMethod="amount"時 | 金額を個別指定 |
| 8 | ratioOverrides | 倍率指定詳細 | RatioOverride[] | No | splitMethod="ratio"時 | 倍率を個別指定 |

### 6.2.4 SplitMethod

| 値 | 論理名 | 説明 |
|---|---|---|
| `"equal"` | 均等割り | 関わった人で均等分割 |
| `"amount"` | 金額指定 | 一部メンバーの金額を固定、残りを均等割り |
| `"ratio"` | 倍率指定 | 倍率比に応じて按分 |

### 6.2.5 AmountOverride

| # | 項目名 | 論理名 | 型 | 必須 | 制約 | 説明 |
|---|---|---|---|---|---|---|
| 1 | memberId | メンバーID | string | Yes | Member.id、participantIdsに含まれる | 対象メンバー |
| 2 | amount | 指定金額 | number | Yes | 0以上の整数 | 負担額（円） |

### 6.2.6 RatioOverride

| # | 項目名 | 論理名 | 型 | 必須 | 制約 | 説明 |
|---|---|---|---|---|---|---|
| 1 | memberId | メンバーID | string | Yes | Member.id、participantIdsに含まれる | 対象メンバー |
| 2 | ratio | 倍率 | number | Yes | 0より大きい数値（小数可） | 負担倍率（デフォルト: 1） |

---

## 6.3 算出データ（非永続化）

精算計算の結果。画面表示に使用するが、LocalStorageには保存しない。

```mermaid
graph LR
    subgraph Input
        AS[AppState<br/>members + expenses]
    end

    subgraph Process
        C1[収支計算]
        C2[送金最小化]
        C3[内訳計算]
    end

    subgraph Output
        MB[MemberBalance[]]
        ST[Settlement[]]
        EB[ExpenseBreakdown[]]
    end

    AS --> C1 --> MB
    MB --> C2 --> ST
    AS --> C3 --> EB
```

### 6.3.1 MemberBalance（メンバー別収支）

| # | 項目名 | 型 | 説明 |
|---|---|---|---|
| 1 | memberId | string | メンバーID |
| 2 | memberName | string | 表示用の名前 |
| 3 | totalPaid | number | 立替総額 |
| 4 | totalOwed | number | 負担総額 |
| 5 | balance | number | 収支（正=受取、負=支払） |

### 6.3.2 Settlement（精算送金）

| # | 項目名 | 型 | 説明 |
|---|---|---|---|
| 1 | fromId | string | 送金元ID |
| 2 | fromName | string | 送金元の名前 |
| 3 | toId | string | 受取先ID |
| 4 | toName | string | 受取先の名前 |
| 5 | amount | number | 送金額（円） |

### 6.3.3 ExpenseBreakdown（お会計別内訳）

| # | 項目名 | 型 | 説明 |
|---|---|---|---|
| 1 | expenseId | string | お会計ID |
| 2 | label | string | お会計名 |
| 3 | amount | number | 合計金額 |
| 4 | payerName | string | 支払者名 |
| 5 | shares | MemberShare[] | メンバー別負担額 |

### 6.3.4 MemberShare（メンバー別負担額）

| # | 項目名 | 型 | 説明 |
|---|---|---|---|
| 1 | memberId | string | メンバーID |
| 2 | memberName | string | 名前 |
| 3 | amount | number | 負担額（円） |

---

## 6.4 URL共有データ

サイズ削減のためキー名を短縮してシリアライズする。

### 6.4.1 SharedData

| # | 短縮キー | 元の項目 | 型 | 説明 |
|---|---|---|---|---|
| 1 | `m` | members | string[] | メンバー名配列（インデックスがID代わり） |
| 2 | `e` | expenses | SharedExpense[] | お会計データ配列 |

### 6.4.2 SharedExpense

| # | 短縮キー | 元の項目 | 型 | 説明 |
|---|---|---|---|---|
| 1 | `l` | label | string | お会計名 |
| 2 | `a` | amount | number | 金額 |
| 3 | `p` | payerId | number | 支払者インデックス |
| 4 | `i` | participantIds | number[] | 関わった人インデックス配列 |
| 5 | `s` | splitMethod | string | "e"/"a"/"r" |
| 6 | `ao` | amountOverrides | [number, number][] | [インデックス, 金額]ペア |
| 7 | `ro` | ratioOverrides | [number, number][] | [インデックス, 倍率]ペア |

### 6.4.3 エンコード・デコードフロー

```mermaid
flowchart LR
    subgraph エンコード
        A[AppState] --> B[SharedDataに変換<br/>メンバー→インデックス<br/>キー名短縮]
        B --> C[JSON.stringify]
        C --> D[Base64エンコード<br/>btoa]
        D --> E["/shared?data={base64}"]
    end

    subgraph デコード
        F["URLから data 取得"] --> G["Base64デコード<br/>atob"]
        G --> H[JSON.parse]
        H --> I[SharedData→AppState変換<br/>インデックス→メンバー名]
        I --> J[精算計算実行]
    end
```

| 項目 | 仕様 |
|---|---|
| URL長制限 | 全体で2,000文字以内 |
| エラー | デコード失敗 or バリデーション不正 → エラー画面表示 |

---

## 6.5 LocalStorage仕様

| 項目 | 仕様 |
|---|---|
| キー名 | `warikan-data` |
| 値の形式 | JSON文字列（AppState） |
| 保存タイミング | メンバー/お会計の追加・編集・削除の各操作直後 |
| 読込タイミング | アプリ初期化時 |
| データ不在時 | `{ members: [], expenses: [] }` で起動 |
| パース失敗時 | 初期状態で起動（破損データは上書き） |
| 削除 | リセット時に `localStorage.removeItem('warikan-data')` |

---

## 6.6 TypeScript型定義（参考）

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
