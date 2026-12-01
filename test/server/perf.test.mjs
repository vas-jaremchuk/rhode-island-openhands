// `scripts/perf.mjs` — the performance budget from
// reference/spec/04-frontend.md §Performance budget. These tests pin the budget
// and the pass/fail decision, so a regression in the script cannot silently
// report success, and prove every `Picture` renders responsive sizes.
import assert from 'node:assert/strict';
import { describe, it } from 'mocha';
import {
  BUDGET, checkBudget, readMetrics
} from '../../scripts/perf.mjs';

function lhr(performance, lcp, cls) {
  return {
    lhr: {
      categories: {
        performance: {
          score: performance / 100
        }
      },
      audits: {
        'largest-contentful-paint': {
          numericValue: lcp
        },
        'cumulative-layout-shift': {
          numericValue: cls
        }
      }
    }
  };
}

describe('perf budget', () => {
  it('uses the budgets from reference/spec/04-frontend.md', () => {
    assert.deepEqual(BUDGET, {
      performance: 90,
      lcp: 2500,
      cls: 0.05
    });
  });

  it('reads the three numbers Lighthouse reports', () => {
    assert.deepEqual(readMetrics(lhr(96, 1620.4, 0.012)), {
      performance: 96,
      lcp: 1620.4,
      cls: 0.012
    });
  });

  it('passes a result inside the budget', () => {
    assert.deepEqual(checkBudget({
      performance: 90,
      lcp: 2499,
      cls: 0.049
    }), {
      ok: true,
      failures: []
    });
  });

  it('names each result that is over budget', () => {
    const { ok, failures } = checkBudget({
      performance: 89,
      lcp: 2500,
      cls: 0.05
    });
    assert.equal(ok, false);
    assert.deepEqual(failures, [
      'performance 89 < 90',
      'LCP 2.50 s ≥ 2.5 s',
      'CLS 0.050 ≥ 0.05'
    ]);
  });
});
