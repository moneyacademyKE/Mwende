# Learnings: Double-Entry Accounting Engine & Cloudflare Edge

## 1. SQLite `last_insert_rowid()` Transaction Trap
*   **The Trap**: When executing multiple insertions within a single database transaction (or D1 `.batch()`), calling `last_insert_rowid()` inside subsequent SQL lines defaults to the row ID of the *previous insert statement* on that connection. If you insert a transaction header and then multiple journal splits, the second journal split will attempt to use the first journal split's row ID as its transaction ID, causing a `FOREIGN KEY constraint failed` error.
*   **The Solution**: Use a stable SQL subquery to resolve the parent ID within the batch:
    ```sql
    (SELECT id FROM transactions ORDER BY id DESC LIMIT 1)
    ```
    This remains constant and correct during the batch execution.

## 2. Dynamic Retained Earnings in Ledger Aggregations
*   **The Finding**: In client-side or edge-compiled ledgers, forcing a "closing the books" routine at the end of each year to zero out revenues/expenses into Retained Earnings is unnecessarily complex and stateful.
*   **The Solution**: Treat the Ledger as an immutable history of events. Retained Earnings is calculated as a *projection* (pure function) over the ledger splits:
    ```
    Retained Earnings = Retained Earnings Account Balance + Cumulative Revenues - Cumulative Expenses
    ```
    This holds true mathematically for any date, enabling instantaneous multi-year comparative reports without writing year-end closing journals.

## 3. SQLite Fixed-Decimal Precision
*   **The Finding**: SQLite lacks a native fixed-precision decimal type (unlike Postgres' `NUMERIC`), leading to floating-point rounding errors (e.g. `0.1 + 0.2 = 0.30000000000000004`) when storing currency as floating-point numbers.
*   **The Solution**: Represent all currency values in **cents (integers)**. A value of `$100.50` is stored as `10050`. Format the value in the UI using simple divisions (`amount / 100`). This completely de-complects mathematical precision from floating-point errors.

## 4. Warm Swiss Editorial Design & Math Compliance Integration
*   **The Finding**: Financial experts require a calm, structured, high-contrast workspace that feels like a physical printed book (warm off-white paper, EB Garamond serif titles, crisp grid lines). Standard SaaS dark modes or flashy glassmorphism dashboards create visual clutter and digital fatigue.
*   **The Solution**:
    - Build a cohesive visual rhythm using pure CSS variables (`--bg-app: #FAF9F5`, `--border-hairline: rgba(47, 47, 47, 0.18)`).
    - Avoid mixing unsupported Tailwind utilities. Instead, declare light-themed layout grids and flex classes in the base CSS.
    - Implement a central "Math Compliance Certificate" that details verification equations ($\text{Assets} = \text{Liabilities} + \text{Equity}$) down to the cent, instantly assuring the expert that the ledger is 100% compliant.

## 5. Mobile Responsiveness Primitives (2026 Standards)
*   **Breakpoint-Less Fluidity**: Modern layout primitives favor fluid spacing using `clamp()` and container queries to dynamically scale typography and margins relative to the parent context, rather than relying on heavy global media queries.
*   **Touch-Target Preservation (A11y)**: Multicolumn forms and inline horizontal splits collapse on small screens ($< 576\text{px}$), squishing fields below the $44\text{px} \times 44\text{px}$ minimum tap target. Transitioning splits from a flex row to a stacked grid on small screens preserves interactive accessibility.
*   **Scroll Containment for Wide Tabular Reports**: Wide multi-year comparative columns in professional financial statements (e.g., KPMG formats) must be wrapped in `overflow-x: auto` scrolling containers. This prevents table overflow from distorting the viewport width and maintains structural integrity.
