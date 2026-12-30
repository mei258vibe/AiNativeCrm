import test from "node:test";
import assert from "node:assert/strict";
import {
  calculate,
  draft,
  day,
  emptyTrade,
  readTrade,
  validate,
  issues,
} from "../lib/trade/model.ts";
const base = {
  ...emptyTrade(),
  market: "DE",
  sku: "LN-04",
  price: "0.10",
  quantity: "3",
  freight: "1.50",
  discount: "0.30",
  paid: "1.20",
  phase: "报价",
  incoterm: "FOB",
  place: "Ningbo",
  expires: "2030-03-10",
  note: "never share this",
};
const today = "2030-03-10";
test("quote uses minor units, including whole yen", () => {
  assert.equal(calculate(base).unpaid, 30);
  assert.equal(
    calculate({ ...emptyTrade(), price: "120", currency: "JPY", quantity: "3" }).unpaid,
    360,
  );
  for (const changes of [
    { currency: "JPY" },
    { paid: "5" },
    { quantity: "-2" },
    { discount: "999" },
    { price: "4.567" },
    { quantity: "9999999", price: "9999999999" },
  ])
    assert.throws(() => calculate({ ...base, ...changes }));
});
test("quotes require valid terms, validity window and quantity", () => {
  assert.match(draft(base, true, today), /FOB Ningbo/);
  assert.doesNotMatch(draft(base, true, today), /never share/);
  for (const changes of [
    { expires: day(-1), moq: "4" },
    { expires: "2030-03-09" },
    { place: "" },
    { incoterm: "待确认" },
    { phase: "询盘" },
  ])
    assert.doesNotMatch(draft({ ...base, ...changes }, true, today), /Proposed total/);
  assert.throws(() => validate({ ...base, expires: "2030-02-30" }));
});
test("retail tracking and exceptions", () => {
  const t = { ...emptyTrade("retail"), market: "US", sku: "BK", phase: "运输中", followUp: today };
  assert.deepEqual(issues(t, today), ["今日跟进", "待补运单"]);
  assert.match(draft({ ...t, tracking: "MOCK-42" }, false), /MOCK-42/);
  assert.doesNotMatch(draft({ ...t, tracking: "MOCK-42", phase: "售后" }, false), /MOCK-42/);
  assert.ok(issues({ ...t, phase: "待发货", shipBy: "2030-03-01" }, today).includes("发货逾期"));
  assert.deepEqual(issues({ ...t, phase: "完成" }, today), []);
});
test("unclassified leads remain unclassified and unknown fields stay out of drafts", () => {
  assert.equal(readTrade(null), null);
  assert.equal(readTrade({ kind: "other" }), null);
  assert.deepEqual(readTrade({ ...base, privateInfo: "internal" }), base);
});
