// functions/api/transactions.js

export async function onRequestGet(context) {
  const { env } = context;
  try {
    // 1. Fetch transactions
    const txRes = await env.DB.prepare("SELECT * FROM transactions ORDER BY date DESC, id DESC").all();
    const txs = txRes.results;

    // 2. Fetch journal lines with account metadata
    const lineRes = await env.DB.prepare(`
      SELECT jl.*, a.name as account_name, a.type as account_type 
      FROM journal_lines jl
      JOIN accounts a ON jl.account_id = a.id
      ORDER BY jl.id ASC
    `).all();
    const lines = lineRes.results;

    // 3. Map lines to transactions
    const linesByTx = {};
    for (const line of lines) {
      if (!linesByTx[line.transaction_id]) {
        linesByTx[line.transaction_id] = [];
      }
      linesByTx[line.transaction_id].push(line);
    }

    const merged = txs.map(tx => ({
      ...tx,
      lines: linesByTx[tx.id] || []
    }));

    return new Response(JSON.stringify(merged), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}

export async function onRequestPost(context) {
  const { env, request } = context;
  try {
    const body = await request.json();
    const { tx, lines } = body;

    // 1. Validations
    if (!tx || !tx.date || !tx.description || !lines || lines.length < 2) {
      return new Response(JSON.stringify({ error: "Invalid transaction payload. Missing date, description, or lines." }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    let totalDebit = 0;
    let totalCredit = 0;
    for (const line of lines) {
      totalDebit += line.debit || 0;
      totalCredit += line.credit || 0;
      if (line.debit > 0 && line.credit > 0) {
        return new Response(JSON.stringify({ error: "A line cannot have both debit and credit." }), {
          status: 400,
          headers: { "Content-Type": "application/json" }
        });
      }
      if (line.debit === 0 && line.credit === 0) {
        return new Response(JSON.stringify({ error: "A line must have a debit or credit." }), {
          status: 400,
          headers: { "Content-Type": "application/json" }
        });
      }
    }

    if (totalDebit !== totalCredit) {
      return new Response(JSON.stringify({ error: `Transaction is unbalanced. Debits: ${totalDebit}, Credits: ${totalCredit}` }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    // 2. Prepare atomic batch query
    const stmts = [];
    stmts.push(
      env.DB.prepare(
        "INSERT INTO transactions (date, description, file_url, file_name) VALUES (?, ?, ?, ?)"
      ).bind(tx.date, tx.description, tx.file_url || null, tx.file_name || null)
    );

    for (const line of lines) {
      stmts.push(
        env.DB.prepare(
          `INSERT INTO journal_lines (transaction_id, account_id, debit, credit) 
           VALUES ((SELECT id FROM transactions ORDER BY id DESC LIMIT 1), ?, ?, ?)`
        ).bind(line.account_id, line.debit || 0, line.credit || 0)
      );
    }

    // Execute transaction batch
    await env.DB.batch(stmts);

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
