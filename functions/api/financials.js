// functions/api/financials.js
import { AccountingEngine } from "../../src/accounting/engine.js";

const makeD1Adapter = (db) => ({
  async query(sql, params = []) {
    const res = await db.prepare(sql).bind(...params).all();
    return res.results;
  },
  async executeBatch(queries) {
    const stmts = queries.map(q => db.prepare(q.sql).bind(...(q.params || [])));
    await db.batch(stmts);
  }
});

export async function onRequestGet(context) {
  const { env, request } = context;
  
  try {
    const url = new URL(request.url);
    const startDate = url.searchParams.get("startDate") || "2025-01-01";
    const endDate = url.searchParams.get("endDate") || "2025-12-31";
    const date = url.searchParams.get("date") || endDate;

    const adapter = makeD1Adapter(env.DB);
    const engine = new AccountingEngine(adapter);

    const trialBalance = await engine.getTrialBalance(date);
    const incomeStatement = await engine.getIncomeStatement(startDate, endDate);
    const balanceSheet = await engine.getBalanceSheet(date);
    const cashFlow = await engine.getCashFlowStatement(startDate, endDate);

    // Compile Statement of Changes in Equity
    // We will pull comparative balances from Prior Year (e.g. startDate - 1 day, i.e., Prior Year 12/31)
    const startYear = parseInt(startDate.substring(0, 4));
    const priorDate = `${startYear - 1}-12-31`;
    
    const priorTB = await engine.getTrialBalance(priorDate);
    const currentTB = await engine.getTrialBalance(date);

    const getBalance = (tb, id) => {
      const act = tb.find(a => a.id === id);
      return act ? act.balance : 0;
    };

    // Retained Earnings (RetEnd) = RetStart + Net Profit - Dividends Paid
    // We need to fetch cumulative profits up to the prior date to find the prior Retained Earnings balance sheet line.
    // So: RetStart = ret_earning_acc_prior + cumulative_prior_net_profit
    const revExpPriorSql = `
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
    const revExpPriorRows = await adapter.query(revExpPriorSql, [priorDate]);
    let cumulativePriorNetProfit = 0;
    for (const row of revExpPriorRows) {
      const debit = Number(row.total_debit);
      const credit = Number(row.total_credit);
      const balance = row.normal_balance === 'DEBIT' ? debit - credit : credit - debit;
      if (row.type === 'REVENUE') {
        cumulativePriorNetProfit += balance;
      } else {
        cumulativePriorNetProfit -= balance;
      }
    }

    const shareCapitalStart = getBalance(priorTB, 'share_capital');
    const shareCapitalEnd = getBalance(currentTB, 'share_capital');
    const shareCapitalChange = shareCapitalEnd - shareCapitalStart;

    const retainedEarningsStart = getBalance(priorTB, 'retained_earnings') + cumulativePriorNetProfit;
    const retainedEarningsEnd = balanceSheet.equity.find(e => e.id === 'retained_earnings')?.balance || 0;
    const dividendsPaid = retainedEarningsStart + incomeStatement.netProfit - retainedEarningsEnd;

    const changesInEquity = {
      shareCapital: {
        start: shareCapitalStart,
        changes: shareCapitalChange,
        end: shareCapitalEnd
      },
      retainedEarnings: {
        start: retainedEarningsStart,
        profit: incomeStatement.netProfit,
        dividends: -dividendsPaid,
        end: retainedEarningsEnd
      },
      total: {
        start: shareCapitalStart + retainedEarningsStart,
        changes: shareCapitalChange + incomeStatement.netProfit - dividendsPaid,
        end: shareCapitalEnd + retainedEarningsEnd
      }
    };

    return new Response(JSON.stringify({
      trialBalance,
      incomeStatement,
      balanceSheet,
      cashFlow,
      changesInEquity
    }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
