import assert from "node:assert/strict";
import test from "node:test";
import { channels, compare, selectRows, sources } from "../src/lib/publicidad.ts";

test("each workbook row enters its channel denominator exactly once", () => {
  const counts = [475, 440, 1088, 1484, 1537];
  const totals = [
    [164555454, 159369261, 278848370, 386916027, 385687346],
    [59119745, 33892263, 102372866, 99852084, 102566887],
    [61787416, 52532386, 62335529, 52826407, 71829749],
  ];
  assert.deepEqual(sources.map(s => s.year), [2017, 2018, 2020, 2021, 2022]);
  sources.forEach(({ year }, i) => {
    const lines = new Set();
    channels.forEach((channel, j) => {
      const { rows } = compare(channel, year === 2022);
      const entries = rows.flatMap(r => r.entries).filter(e => e.year === year);
      assert.equal(entries.reduce((sum, entry) => sum + entry.cents, 0), totals[j][i]);
      for (const entry of entries) {
        for (const line of entry.lines) {
          assert.ok(line >= 2 && !lines.has(line));
          lines.add(line);
        }
      }
    });
    assert.equal(lines.size, counts[i]);
  });
});

test("two-year share uses the entire channel even after search and switching windows", () => {
  const { rows, first, last } = compare("Internet");
  const [ok] = selectRows(rows, "okdiar", "sube");
  assert.equal(ok.start.cents, 796000);
  assert.equal(ok.end.cents, 26333433);
  assert.equal(first.total, 323924715);
  assert.equal(last.total, 665764397);
  assert.equal(ok.change.toFixed(2), "3.71");
  assert.equal(selectRows(compare("Internet", true).rows, "okdiar", "sube")[0].end.cents, 31446100);
  assert.equal(selectRows(rows, "eldiario.es", "sube")[0].end.cents, 12176192);
  assert.equal(selectRows(compare("Radio").rows, "radio madrid om", "baja")[0].change.toFixed(2), "-16.62");
});

test("missing labels are distinct from recorded zeros and partial coverage", () => {
  const { rows } = compare("Internet");
  const [absent] = selectRows(rows, "Público.es", "sale");
  assert.equal(absent.start.cents, 3501905);
  assert.equal(absent.end, null);
  assert.equal(absent.change, null);
  assert.equal(selectRows(rows, "Público.es", "baja").length, 0);
  assert.equal(selectRows(rows, "INFOUSERA", "sale")[0].start.cents, 0);
  const partial = rows.find(r => r.name === "FACEBOOK");
  assert.equal(partial.end.years, 1);
  assert.equal(partial.change, null);
  assert.ok(selectRows(rows, "", "entra").every(row => row.start === null));
});
