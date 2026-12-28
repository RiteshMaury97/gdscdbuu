import test from "node:test";
import assert from "node:assert/strict";
import {
  spreadsheetCellForExport,
  subscriberImportLimits,
  validateSubscriberSheetShape,
} from "../src/lib/subscriber-spreadsheet.ts";

test("spreadsheet import limits bound bytes, rows, columns and sheets", () => {
  assert.equal(subscriberImportLimits.bytes, 2 * 1024 * 1024);
  assert.equal(subscriberImportLimits.rows, 1_000);
  assert.equal(subscriberImportLimits.columns, 20);
  assert.equal(subscriberImportLimits.sheets, 20);
  assert.equal(validateSubscriberSheetShape(1_001, [2, 20]), true);
  assert.equal(validateSubscriberSheetShape(1_002, [2]), false);
  assert.equal(validateSubscriberSheetShape(3, [21]), false);
});

test("spreadsheet exports neutralize formula-like text while preserving ordinary values", () => {
  assert.equal(spreadsheetCellForExport("=HYPERLINK(\"https://bad\")"), "'=HYPERLINK(\"https://bad\")");
  assert.equal(spreadsheetCellForExport("  @SUM(A1:A2)"), "'  @SUM(A1:A2)");
  assert.equal(spreadsheetCellForExport("person@example.com"), "person@example.com");
});
