# Test data

## Kiy Motors (sample)

- `kiy-motors-request.txt`: the natural-language business request.
- `kiy-motors-context.json`: the matching context JSON.

Use the **تحميل مثال معرض السيارات** button in the app for the same data. The
embedded sample lives in `src/lib/sample.ts`.

The sample is intentionally under-capitalized: 200,000 JPY against a business
that needs inventory, rent, payroll and licensing. It is useful for checking:

- `insufficient_capital` feasibility and a low overall confidence.
- `W_CAPITAL_INSUFFICIENT` and `W_LOW_CONFIDENCE` warnings.
- A worst-case loss that is driven by low sales, not by mismatched COGS.
- Year-2 carry-forward of a negative ending cash balance.

## Regression check

```bash
npm run test:calc
```

The script uses the same Kiy Motors numbers and asserts:

- worst-case loss is not inflated by pairing low units with high-volume COGS;
- competition intensity lowers sell-through;
- insufficient capital forces low confidence and the capital warning;
- year 2 opens with year 1's ending cash and keeps the same no-change estimate.
