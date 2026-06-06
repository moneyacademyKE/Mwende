-- Drop tables if they exist
DROP TABLE IF EXISTS journal_lines;
DROP TABLE IF EXISTS transactions;
DROP TABLE IF EXISTS accounts;

-- Chart of Accounts table
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE')),
  normal_balance TEXT NOT NULL CHECK(normal_balance IN ('DEBIT', 'CREDIT')),
  note_reference TEXT
);

-- Transactions header table
CREATE TABLE transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL CHECK(date LIKE '____-__-__'), -- YYYY-MM-DD format check
  description TEXT NOT NULL,
  file_url TEXT,
  file_name TEXT
);

-- Journal Lines splits table
CREATE TABLE journal_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  debit INTEGER NOT NULL DEFAULT 0 CHECK(debit >= 0),
  credit INTEGER NOT NULL DEFAULT 0 CHECK(credit >= 0),
  CHECK ((debit > 0 AND credit = 0) OR (credit > 0 AND debit = 0))
);

-- Indexing for speed and foreign keys
CREATE INDEX idx_journal_lines_transaction ON journal_lines(transaction_id);
CREATE INDEX idx_journal_lines_account ON journal_lines(account_id);
CREATE INDEX idx_transactions_date ON transactions(date);

-- Seed Standard Chart of Accounts (IFRS Compliant)
INSERT INTO accounts (id, name, type, normal_balance, note_reference) VALUES
  ('cash', 'Cash and cash equivalents', 'ASSET', 'DEBIT', '6'),
  ('receivables', 'Trade and other receivables', 'ASSET', 'DEBIT', '7'),
  ('inventories', 'Inventories', 'ASSET', 'DEBIT', '8'),
  ('equipment', 'Property, plant and equipment', 'ASSET', 'DEBIT', '9'),
  ('payables', 'Trade and other payables', 'LIABILITY', 'CREDIT', '10'),
  ('loans', 'Loans and borrowings', 'LIABILITY', 'CREDIT', '11'),
  ('tax_payable', 'Current tax liabilities', 'LIABILITY', 'CREDIT', NULL),
  ('share_capital', 'Share capital', 'EQUITY', 'CREDIT', '12'),
  ('retained_earnings', 'Retained earnings', 'EQUITY', 'CREDIT', NULL),
  ('revenue', 'Revenue from contracts with customers', 'REVENUE', 'CREDIT', '5'),
  ('other_income', 'Other income', 'REVENUE', 'CREDIT', NULL),
  ('cost_of_sales', 'Cost of sales', 'EXPENSE', 'DEBIT', NULL),
  ('rent_expense', 'Rent and facilities', 'EXPENSE', 'DEBIT', NULL),
  ('utilities_expense', 'Light, power, and water', 'EXPENSE', 'DEBIT', NULL),
  ('software_expense', 'IT and communication', 'EXPENSE', 'DEBIT', NULL),
  ('administrative_expense', 'Administrative and research expenses', 'EXPENSE', 'DEBIT', NULL),
  ('finance_cost', 'Finance costs', 'EXPENSE', 'DEBIT', NULL),
  ('depreciation_expense', 'Depreciation and amortization', 'EXPENSE', 'DEBIT', '9'),
  ('tax_expense', 'Income tax expense', 'EXPENSE', 'DEBIT', NULL);
