import { readFileSync } from 'fs';
import { join } from 'path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { AccountingEngine } from './engine.js';

describe('Accounting Engine Double-Entry Tests', () => {
  let db;
  let adapter;
  let engine;

  beforeEach(() => {
    // 1. Create in-memory SQLite DB
    db = new DatabaseSync(':memory:');
    
    // 2. Load and run migrations schema
    const schemaPath = join(process.cwd(), 'migrations', '0000_schema.sql');
    const schemaSql = readFileSync(schemaPath, 'utf8');
    db.exec(schemaSql);

    // 3. Setup adapter and engine
    adapter = {
      async query(sql, params = []) {
        const stmt = db.prepare(sql);
        return stmt.all(...params);
      },
      async executeBatch(queries) {
        db.exec('BEGIN TRANSACTION');
        try {
          for (const q of queries) {
            db.prepare(q.sql).run(...(q.params || []));
          }
          db.exec('COMMIT');
        } catch (e) {
          db.exec('ROLLBACK');
          throw e;
        }
      }
    };
    engine = new AccountingEngine(adapter);
  });

  it('should seed standard accounts correctly', async () => {
    const accounts = await engine.getAccounts();
    assert.equal(accounts.length, 19); // 19 seeded accounts
    
    const cash = accounts.find(a => a.id === 'cash');
    assert.equal(cash.name, 'Cash and cash equivalents');
    assert.equal(cash.type, 'ASSET');
    assert.equal(cash.normal_balance, 'DEBIT');
  });

  it('should successfully insert a balanced double-entry transaction', async () => {
    // Debits = Credits = $5,000 (represented as 500,000 cents)
    const tx = { date: '2025-01-01', description: 'Share capital injection' };
    const lines = [
      { account_id: 'cash', debit: 500000, credit: 0 },
      { account_id: 'share_capital', debit: 0, credit: 500000 }
    ];

    await engine.insertTransaction(tx, lines);

    const txs = await engine.getTransactions();
    assert.equal(txs.length, 1);
    assert.equal(txs[0].description, 'Share capital injection');
    assert.equal(txs[0].lines.length, 2);

    const tb = await engine.getTrialBalance('2025-01-01');
    const cashAcct = tb.find(a => a.id === 'cash');
    const capAcct = tb.find(a => a.id === 'share_capital');

    assert.equal(cashAcct.balance, 500000);
    assert.equal(capAcct.balance, 500000);
  });

  it('should reject an unbalanced transaction', async () => {
    const tx = { date: '2025-01-01', description: 'Unbalanced entry' };
    const lines = [
      { account_id: 'cash', debit: 500000, credit: 0 },
      { account_id: 'share_capital', debit: 0, credit: 490000 } // Diff 10,000 cents
    ];

    await assert.rejects(
      async () => {
        await engine.insertTransaction(tx, lines);
      },
      /unbalanced/i
    );
  });

  it('should reject lines with both debit and credit', async () => {
    const tx = { date: '2025-01-01', description: 'Invalid line' };
    const lines = [
      { account_id: 'cash', debit: 10000, credit: 10000 },
      { account_id: 'share_capital', debit: 0, credit: 20000 }
    ];

    await assert.rejects(
      async () => {
        await engine.insertTransaction(tx, lines);
      },
      /cannot have both debit and credit/i
    );
  });

  it('should compile accurate Income Statement and Balance Sheet', async () => {
    // Setup initial equity: Cash $10,000, Share Capital $10,000
    await engine.insertTransaction(
      { date: '2025-01-01', description: 'Initial Capital' },
      [
        { account_id: 'cash', debit: 1000000, credit: 0 },
        { account_id: 'share_capital', debit: 0, credit: 1000000 }
      ]
    );

    // Record Revenue: Receivables $3,000, Revenue $3,000
    await engine.insertTransaction(
      { date: '2025-02-01', description: 'SaaS Sales' },
      [
        { account_id: 'receivables', debit: 300000, credit: 0 },
        { account_id: 'revenue', debit: 0, credit: 300000 }
      ]
    );

    // Record Expenses: Rent Expense $1,000, Cash $1,000
    await engine.insertTransaction(
      { date: '2025-02-15', description: 'Office Rent' },
      [
        { account_id: 'rent_expense', debit: 100000, credit: 0 },
        { account_id: 'cash', debit: 0, credit: 100000 }
      ]
    );

    // Run Reports for period 2025-01-01 to 2025-02-28
    const is = await engine.getIncomeStatement('2025-01-01', '2025-02-28');
    assert.equal(is.revenue, 300000);
    assert.equal(is.operatingExpenses, 100000);
    assert.equal(is.netProfit, 200000); // Net profit = $2,000

    const bs = await engine.getBalanceSheet('2025-02-28');
    assert.equal(bs.isBalanced, true);
    assert.equal(bs.totalAssets, 1200000); // Cash ($9,000) + Receivables ($3,000) = $12,000
    assert.equal(bs.totalLiabilities, 0);
    assert.equal(bs.totalEquity, 1200000); // Share Capital ($10,000) + Retained Earnings ($2,000 net profit) = $12,000
  });

  it('should compile an accurate Cash Flow Statement reconciling cash change', async () => {
    // 1. Initial Capital: Cash $10,000, Capital $10,000
    await engine.insertTransaction(
      { date: '2025-01-01', description: 'Capital Injection' },
      [
        { account_id: 'cash', debit: 1000000, credit: 0 },
        { account_id: 'share_capital', debit: 0, credit: 1000000 }
      ]
    );

    // 2. Buy Equipment: Equipment $2,500, Cash $2,500 (Investing Cash Outflow)
    await engine.insertTransaction(
      { date: '2025-01-15', description: 'Laptops Purchase' },
      [
        { account_id: 'equipment', debit: 250000, credit: 0 },
        { account_id: 'cash', debit: 0, credit: 250000 }
      ]
    );

    // 3. SaaS Revenue (Unpaid): Receivables $4,000, Revenue $4,000
    await engine.insertTransaction(
      { date: '2025-02-01', description: 'Project Invoice' },
      [
        { account_id: 'receivables', debit: 400000, credit: 0 },
        { account_id: 'revenue', debit: 0, credit: 400000 }
      ]
    );

    // 4. Rent Expense (Paid): Rent Expense $1,000, Cash $1,000
    await engine.insertTransaction(
      { date: '2025-02-10', description: 'Office Rent' },
      [
        { account_id: 'rent_expense', debit: 100000, credit: 0 },
        { account_id: 'cash', debit: 0, credit: 100000 }
      ]
    );

    // 5. Operating Payables: Software Expense $500, Payables $500 (Increase in Payables)
    await engine.insertTransaction(
      { date: '2025-02-28', description: 'AWS Bill unpaid' },
      [
        { account_id: 'software_expense', debit: 50000, credit: 0 },
        { account_id: 'payables', debit: 0, credit: 50000 }
      ]
    );

    // Cash End = $10,000 - $2,500 (equipment) - $1,000 (rent) = $6,500 (650,000 cents)
    const cf = await engine.getCashFlowStatement('2025-01-01', '2025-12-31');
    
    assert.equal(cf.cashStart, 0);
    assert.equal(cf.cashEnd, 650000);
    assert.equal(cf.netChangeInCash, 650000);
    assert.equal(cf.reconciliationError, 0); // Perfect reconciliation!

    // Let's break down components:
    // Net profit = $4,000 (Rev) - $1,000 (Rent) - $500 (Software) = $2,500 (250,000 cents)
    // Operating cash flow = Net profit ($2,500) - Increase in Receivables ($4,000) + Increase in Payables ($500) = -$1,000 (-100,000 cents)
    assert.equal(cf.operatingCashFlow, -100000);
    
    // Investing cash flow = Purchase of Equipment = -$2,500 (-250,000 cents)
    assert.equal(cf.investingCashFlow, -250000);

    // Financing cash flow = Capital change = +$10,000 (1,000,000 cents)
    assert.equal(cf.financingCashFlow, 1000000);

    // Net cash flow = Operating (-1,000) + Investing (-2,500) + Financing (+10,000) = +$6,500 (650,000 cents)
    assert.equal(cf.netChangeInCash, 650000);
  });
});
