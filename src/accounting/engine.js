/**
 * Double-Entry Accounting Engine
 * Enforces transactional integrity and compiles IFRS statements.
 */
export class AccountingEngine {
  constructor(dbAdapter) {
    this.db = dbAdapter;
  }

  /**
   * Add a new journal transaction.
   * Enforces Debits = Credits.
   * 
   * @param {Object} tx - { date: 'YYYY-MM-DD', description: 'Rent payment', file_url: '', file_name: '' }
   * @param {Array} lines - Array of { account_id, debit, credit } in cents.
   */
  async insertTransaction(tx, lines) {
    // 1. Verify lines exist
    if (!lines || lines.length < 2) {
      throw new Error("A transaction must contain at least two journal lines.");
    }

    // 2. Validate debits and credits balance
    let totalDebit = 0;
    let totalCredit = 0;
    for (const line of lines) {
      totalDebit += line.debit || 0;
      totalCredit += line.credit || 0;
      if (line.debit > 0 && line.credit > 0) {
        throw new Error("A single journal line cannot have both debit and credit amounts.");
      }
      if (line.debit === 0 && line.credit === 0) {
        throw new Error("A journal line must have either a debit or a credit amount.");
      }
    }

    if (totalDebit !== totalCredit) {
      throw new Error(`Transaction is unbalanced. Debits: ${totalDebit / 100}, Credits: ${totalCredit / 100}`);
    }

    // 3. Build batch insert
    const queries = [];
    queries.push({
      sql: `INSERT INTO transactions (date, description, file_url, file_name) VALUES (?, ?, ?, ?)`,
      params: [tx.date, tx.description, tx.file_url || null, tx.file_name || null]
    });

    // We'll select the last inserted ID. In SQLite, last_insert_rowid() is safe inside a transaction.
    // However, because we run batch, we can insert the transaction header first, or insert them separately.
    // In D1 batch, all statements are run in order.
    // To link lines, we can insert the transaction, get the ID, and then insert the lines.
    // So the dbAdapter transaction needs to run in sequence.
    // Let's implement this inside the adapter or engine.
    // Let's create an executeTransaction method in our adapter that handles the sequence.
    // Alternatively, we can let the engine execute them in sequence if the database holds a connection.
    // Wait, D1's batch runs all statements in a single connection. Can we use last_insert_rowid() inside a batch?
    // Yes! The batch runs in a single transaction, so `INSERT INTO journal_lines (transaction_id, ...) VALUES (last_insert_rowid(), ...)`
    // will correctly map to the transaction inserted in the previous statement of the batch!
    // This is a standard and highly efficient SQLite pattern.

    for (const line of lines) {
      queries.push({
        sql: `INSERT INTO journal_lines (transaction_id, account_id, debit, credit) 
              VALUES ((SELECT id FROM transactions ORDER BY id DESC LIMIT 1), ?, ?, ?)`,
        params: [line.account_id, line.debit || 0, line.credit || 0]
      });
    }

    await this.db.executeBatch(queries);
  }

  /**
   * Fetch all accounts
   */
  async getAccounts() {
    return await this.db.query("SELECT * FROM accounts ORDER BY id ASC");
  }

  /**
   * Fetch all transactions with their journal lines.
   */
  async getTransactions() {
    const txs = await this.db.query("SELECT * FROM transactions ORDER BY date DESC, id DESC");
    const lines = await this.db.query(`
      SELECT jl.*, a.name as account_name, a.type as account_type 
      FROM journal_lines jl
      JOIN accounts a ON jl.account_id = a.id
      ORDER BY jl.id ASC
    `);

    // Group lines by transaction_id
    const linesByTx = {};
    for (const line of lines) {
      if (!linesByTx[line.transaction_id]) {
        linesByTx[line.transaction_id] = [];
      }
      linesByTx[line.transaction_id].push(line);
    }

    // Attach lines to transactions
    return txs.map(tx => ({
      ...tx,
      lines: linesByTx[tx.id] || []
    }));
  }

  /**
   * Compiles the Trial Balance up to a specific date.
   * Returns accounts with debit/credit totals and current balance.
   */
  async getTrialBalance(date) {
    const sql = `
      SELECT 
        a.id,
        a.name,
        a.type,
        a.normal_balance,
        a.note_reference,
        COALESCE(SUM(CASE WHEN t.date <= ? THEN jl.debit ELSE 0 END), 0) as total_debit,
        COALESCE(SUM(CASE WHEN t.date <= ? THEN jl.credit ELSE 0 END), 0) as total_credit
      FROM accounts a
      LEFT JOIN journal_lines jl ON a.id = jl.account_id
      LEFT JOIN transactions t ON jl.transaction_id = t.id
      GROUP BY a.id, a.name, a.type, a.normal_balance, a.note_reference
    `;
    const rows = await this.db.query(sql, [date, date]);

    return rows.map(r => {
      const debit = Number(r.total_debit);
      const credit = Number(r.total_credit);
      const balance = r.normal_balance === 'DEBIT' ? debit - credit : credit - debit;
      return {
        id: r.id,
        name: r.name,
        type: r.type,
        normal_balance: r.normal_balance,
        note_reference: r.note_reference,
        debit,
        credit,
        balance
      };
    });
  }

  /**
   * Compiles the Income Statement (Profit & Loss) for a date range.
   */
  async getIncomeStatement(startDate, endDate) {
    const sql = `
      SELECT 
        a.id,
        a.name,
        a.type,
        a.normal_balance,
        a.note_reference,
        COALESCE(SUM(jl.debit), 0) as total_debit,
        COALESCE(SUM(jl.credit), 0) as total_credit
      FROM accounts a
      JOIN journal_lines jl ON a.id = jl.account_id
      JOIN transactions t ON jl.transaction_id = t.id
      WHERE t.date >= ? AND t.date <= ? AND a.type IN ('REVENUE', 'EXPENSE')
      GROUP BY a.id, a.name, a.type, a.normal_balance, a.note_reference
    `;
    const rows = await this.db.query(sql, [startDate, endDate]);

    let revenue = 0;
    let costOfSales = 0;
    let administrativeExpenses = 0;
    let financeCosts = 0;
    let taxExpense = 0;

    const breakdown = {
      revenue: [],
      otherIncome: [],
      costOfSales: [],
      operatingExpenses: [],
      financeCosts: [],
      taxExpense: []
    };

    for (const r of rows) {
      const debit = Number(r.total_debit);
      const credit = Number(r.total_credit);
      const balance = r.normal_balance === 'DEBIT' ? debit - credit : credit - debit;

      if (r.id === 'revenue') {
        revenue += balance;
        breakdown.revenue.push({ id: r.id, name: r.name, balance });
      } else if (r.id === 'other_income') {
        breakdown.otherIncome.push({ id: r.id, name: r.name, balance });
      } else if (r.id === 'cost_of_sales') {
        costOfSales += balance;
        breakdown.costOfSales.push({ id: r.id, name: r.name, balance });
      } else if (r.id === 'tax_expense') {
        taxExpense += balance;
        breakdown.taxExpense.push({ id: r.id, name: r.name, balance });
      } else if (r.id === 'finance_cost') {
        financeCosts += balance;
        breakdown.financeCosts.push({ id: r.id, name: r.name, balance });
      } else {
        administrativeExpenses += balance;
        breakdown.operatingExpenses.push({ id: r.id, name: r.name, balance });
      }
    }

    const otherIncomeSum = breakdown.otherIncome.reduce((sum, item) => sum + item.balance, 0);
    const grossProfit = revenue - costOfSales;
    const operatingProfit = grossProfit + otherIncomeSum - administrativeExpenses;
    const profitBeforeTax = operatingProfit - financeCosts;
    const netProfit = profitBeforeTax - taxExpense;

    return {
      revenue,
      costOfSales,
      grossProfit,
      otherIncome: otherIncomeSum,
      operatingExpenses: administrativeExpenses,
      operatingProfit,
      financeCosts,
      profitBeforeTax,
      taxExpense,
      netProfit,
      breakdown
    };
  }

  /**
   * Compiles the Balance Sheet at a target date.
   */
  async getBalanceSheet(date) {
    const trialBalance = await this.getTrialBalance(date);

    // Calculate Net Profit of ALL TIME up to date (this goes into Retained Earnings)
    // Net profit of all time = Sum(all revenues) - Sum(all expenses) up to date
    const revExpSql = `
      SELECT 
        a.type,
        a.normal_balance,
        COALESCE(SUM(jl.debit), 0) as total_debit,
        COALESCE(SUM(jl.credit), 0) as total_credit
      FROM accounts a
      JOIN journal_lines jl ON a.id = jl.account_id
      JOIN transactions t ON jl.transaction_id = t.id
      WHERE t.date <= ? AND a.type IN ('REVENUE', 'EXPENSE')
      GROUP BY a.type, a.normal_balance
    `;
    const revExpRows = await revExpSql ? await this.db.query(revExpSql, [date]) : [];
    let cumulativeNetProfit = 0;
    for (const row of revExpRows) {
      const debit = Number(row.total_debit);
      const credit = Number(row.total_credit);
      const balance = row.normal_balance === 'DEBIT' ? debit - credit : credit - debit;
      if (row.type === 'REVENUE') {
        cumulativeNetProfit += balance;
      } else {
        cumulativeNetProfit -= balance; // subtract expenses
      }
    }

    const assets = [];
    const liabilities = [];
    const equity = [];

    let totalAssets = 0;
    let totalLiabilities = 0;
    let totalEquity = 0;

    for (const act of trialBalance) {
      if (act.type === 'ASSET') {
        assets.push(act);
        totalAssets += act.balance;
      } else if (act.type === 'LIABILITY') {
        liabilities.push(act);
        totalLiabilities += act.balance;
      } else if (act.type === 'EQUITY') {
        let balance = act.balance;
        if (act.id === 'retained_earnings') {
          balance += cumulativeNetProfit;
        }
        equity.push({ ...act, balance });
        totalEquity += balance;
      }
    }

    return {
      date,
      assets,
      liabilities,
      equity,
      totalAssets,
      totalLiabilities,
      totalEquity,
      isBalanced: totalAssets === (totalLiabilities + totalEquity)
    };
  }

  /**
   * Compiles the Cash Flow Statement using the INDIRECT METHOD for a period.
   */
  async getCashFlowStatement(startDate, endDate) {
    // 1. Get Income Statement for the period
    const is = await this.getIncomeStatement(startDate, endDate);

    // 2. Get Trial Balances at the start and end to calculate changes in balance sheet accounts.
    // Standard accounting logic:
    // Change in Cash = Cash(end) - Cash(start)
    // Change in Receivables = Receivables(end) - Receivables(start)
    // Change in Inventories = Inventories(end) - Inventories(start)
    // Change in Payables = Payables(end) - Payables(start)
    // Change in Taxes Payable = TaxPayable(end) - TaxPayable(start)
    // Change in Loans = Loans(end) - Loans(start)
    // Change in Share Capital = ShareCapital(end) - ShareCapital(start)

    // Wait! To compare balance sheet changes, we need start dates.
    // The comparative start date for changes is the day before startDate.
    // For example, if period is 2025-01-01 to 2025-12-31, the start balance is at 2024-12-31,
    // and the end balance is at 2025-12-31.
    // Let's find the date immediately preceding the start of our period.
    const startYear = parseInt(startDate.substring(0, 4));
    const priorDate = `${startYear - 1}-12-31`; // Standard comparative date

    const tbStart = await this.getTrialBalance(priorDate);
    const tbEnd = await this.getTrialBalance(endDate);

    const getBalance = (tb, id) => {
      const act = tb.find(a => a.id === id);
      return act ? act.balance : 0;
    };

    const cashStart = getBalance(tbStart, 'cash');
    const cashEnd = getBalance(tbEnd, 'cash');

    const recStart = getBalance(tbStart, 'receivables');
    const recEnd = getBalance(tbEnd, 'receivables');

    const invStart = getBalance(tbStart, 'inventories');
    const invEnd = getBalance(tbEnd, 'inventories');

    const payStart = getBalance(tbStart, 'payables');
    const payEnd = getBalance(tbEnd, 'payables');

    const taxPayStart = getBalance(tbStart, 'tax_payable');
    const taxPayEnd = getBalance(tbEnd, 'tax_payable');

    const equipStart = getBalance(tbStart, 'equipment');
    const equipEnd = getBalance(tbEnd, 'equipment');

    const loanStart = getBalance(tbStart, 'loans');
    const loanEnd = getBalance(tbEnd, 'loans');

    const capStart = getBalance(tbStart, 'share_capital');
    const capEnd = getBalance(tbEnd, 'share_capital');

    // 3. Get Depreciation for the period
    const depExp = getBalance(tbEnd, 'depreciation_expense') - getBalance(tbStart, 'depreciation_expense');
    // Note: Since depreciation is an expense, it is normally closed at year-end.
    // In our model, expense balances just accumulate because we don't close.
    // So the depreciation expense for the period is exactly the difference between the accumulated depreciation expense!
    // This is a beautiful property of non-closed ledger aggregation!

    // 4. Calculate Cash Flow Sections

    // Operating Activities:
    // Profit before tax + Depreciation (non-cash) + Change in Payables - Change in Receivables - Change in Inventories - Income Tax Paid
    // Let's approximate:
    const changeInReceivables = recEnd - recStart;
    const changeInInventories = invEnd - invStart;
    const changeInPayables = payEnd - payStart;
    const changeInTaxPayable = taxPayEnd - taxPayStart;

    // Income tax paid = Tax Expense + Tax Payable(start) - Tax Payable(end)
    const taxPaid = is.taxExpense + taxPayStart - taxPayEnd;

    const operatingCashFlow = is.netProfit 
      + depExp 
      - changeInReceivables 
      - changeInInventories 
      + changeInPayables 
      + changeInTaxPayable;

    // Investing Activities:
    // Purchase of Property, plant and equipment
    // Equipment Net change = Equipment(end) - Equipment(start)
    // In a simple model, the net change in Equipment (before depreciation) represents purchases.
    // Actually, equipment account is stored at cost, and depreciation is recorded in a separate depreciation account.
    // Since 'equipment' represents cost, change in equipment = purchases!
    const purchaseOfPPE = equipEnd - equipStart;
    const investingCashFlow = -purchaseOfPPE;

    // Financing Activities:
    // Proceeds from Loans + Proceeds from Share Capital - Dividends Paid
    const changeInLoans = loanEnd - loanStart;
    const changeInCapital = capEnd - capStart;

    // Let's assume dividends paid are recorded in retained earnings.
    // We must use the compiled retained earnings balance at the start and end of the period.
    const getRetainedEarningsCompiled = async (d) => {
      const tb = await this.getTrialBalance(d);
      const rawRE = tb.find(a => a.id === 'retained_earnings')?.balance || 0;
      
      const revExpSql = `
        SELECT 
          a.type,
          a.normal_balance,
          COALESCE(SUM(jl.debit), 0) as total_debit,
          COALESCE(SUM(jl.credit), 0) as total_credit
        FROM accounts a
        JOIN journal_lines jl ON a.id = jl.account_id
        JOIN transactions t ON jl.transaction_id = t.id
        WHERE t.date <= ? AND a.type IN ('REVENUE', 'EXPENSE')
        GROUP BY a.type, a.normal_balance
      `;
      const revExpRows = await this.db.query(revExpSql, [d]);
      let cumulativeNetProfit = 0;
      for (const row of revExpRows) {
        const debit = Number(row.total_debit);
        const credit = Number(row.total_credit);
        const balance = row.normal_balance === 'DEBIT' ? debit - credit : credit - debit;
        if (row.type === 'REVENUE') {
          cumulativeNetProfit += balance;
        } else {
          cumulativeNetProfit -= balance;
        }
      }
      return rawRE + cumulativeNetProfit;
    };

    const retStart = await getRetainedEarningsCompiled(priorDate);
    const retEnd = await getRetainedEarningsCompiled(endDate);
    const dividendsPaid = retStart + is.netProfit - retEnd;

    const financingCashFlow = changeInLoans + changeInCapital - dividendsPaid;

    const netChangeInCash = operatingCashFlow + investingCashFlow + financingCashFlow;

    return {
      netProfit: is.netProfit,
      depreciation: depExp,
      changeInReceivables,
      changeInInventories,
      changeInPayables,
      changeInTaxPayable,
      operatingCashFlow,
      purchaseOfPPE,
      investingCashFlow,
      proceedsFromLoans: changeInLoans,
      proceedsFromCapital: changeInCapital,
      dividendsPaid,
      financingCashFlow,
      netChangeInCash,
      cashStart,
      cashEnd,
      reconciliationError: cashEnd - cashStart - netChangeInCash
    };
  }
}
