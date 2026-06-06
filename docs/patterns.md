# Reusable Patterns: Financial Statement Generators

## 1. Double-Entry SQLite Schema
This standard schema enforces double-entry rules (each split belongs to a transaction, splits are either debit or credit, and accounts have strict types).

```sql
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE')),
  normal_balance TEXT NOT NULL CHECK(normal_balance IN ('DEBIT', 'CREDIT')),
  note_reference TEXT
);

CREATE TABLE transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL CHECK(date LIKE '____-__-__'),
  description TEXT NOT NULL,
  file_url TEXT,
  file_name TEXT
);

CREATE TABLE journal_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  debit INTEGER NOT NULL DEFAULT 0 CHECK(debit >= 0),
  credit INTEGER NOT NULL DEFAULT 0 CHECK(credit >= 0),
  CHECK ((debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0))
);
```

## 2. In-Process SVG Vector Documents
To prevent using external image host dependencies or heavy files, compile mock documents dynamically using in-process SVG XML strings. Covert them to Base64 data URLs for seamless iframe previews:

```javascript
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800">...</svg>`;
const dataUrl = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
```

## 3. High-Fidelity Report Print Media Styles
To achieve publication-quality PDF printouts (like KPMG illustrative guidelines) directly from standard HTML:
- Lock styles inside a print wrapper.
- Use print-optimized typography (`EB Garamond` serif).
- Handle page-breaks and margins cleanly using `@media print` directives.

```css
@media print {
  body {
    background-color: #fff !important;
    color: #000 !important;
  }
  .sidebar, .btn, .no-print {
    display: none !important;
  }
  .page-break {
    page-break-before: always !important;
  }
  .kpmg-table {
    page-break-inside: avoid !important;
  }
}

## 4. Mathematical Compliance Verification Pattern
This pattern compiles and presents mathematical validations of double-entry ledger data down to the cent in client-side applications.

```javascript
// Verification 1: Balance Sheet Assets = Liabilities + Equity
const totalAssets = financials()?.balanceSheet?.totalAssets || 0;
const totalLiabilities = financials()?.balanceSheet?.totalLiabilities || 0;
const totalEquity = financials()?.balanceSheet?.equity.reduce((sum, e) => sum + e.balance, 0) || 0;
const isBalanceSheetEqual = totalAssets === (totalLiabilities + totalEquity);

// Verification 2: Cash Flow Statement Reconciliation
// Ending Cash = Starting Cash + Net Cash Change
const reconciliationError = financials()?.cashFlow?.reconciliationError || 0;
const isCashFlowReconciled = reconciliationError === 0;

// Rendering in JSX
<div class="compliance-certificate" classList={{ invalid: !isBalanceSheetEqual || !isCashFlowReconciled }}>
  <div class="compliance-header">
    <span class="compliance-title">
      {(!isBalanceSheetEqual || !isCashFlowReconciled) ? "Warning" : "Compliant"}
    </span>
  </div>
  <div class="compliance-math">
    {isBalanceSheetEqual ? "MATCHED" : "UNBALANCED"}
  </div>
</div>
```

## 5. Mobile Scroll Containment and Reflow Grid Pattern
This pattern ensures wide tabular data remains scrollable and interactive inputs stack cleanly to maintain $44\text{px} \times 44\text{px}$ touch target sizes on phone screens ($< 576\text{px}$).

### Responsive CSS Utilities
```css
.kpmg-table-wrapper {
  overflow-x: auto;
  width: 100%;
  -webkit-overflow-scrolling: touch;
}

@media (max-width: 576px) {
  .split-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
    border-bottom: 1px dashed var(--border-hairline);
    padding-bottom: 1rem;
    margin-bottom: 0.5rem;
  }
  
  .split-row select {
    grid-column: span 2;
    width: 100%;
  }
  
  .split-row input {
    width: 100% !important;
  }
  
  .split-row button {
    grid-column: span 2;
    width: 100%;
    justify-content: center;
  }
}
```

### Fluid Layout Integration in SolidJS
```jsx
<div class="kpmg-table-wrapper">
  <table class="kpmg-table">
    <thead>
      <tr>
        <th>Particulars</th>
        <th>FY25</th>
        <th>FY24</th>
      </tr>
    </thead>
    <tbody>
      {/* ... data rows ... */}
    </tbody>
  </table>
</div>
```
