import { createRoot } from "react-dom/client";
import { useState } from "react";
import { TradeDesk } from "../../components/trade/TradeDesk";
import { field, day, emptyTrade } from "../../lib/trade/model";
const cases = [
  [
    "Nordlicht Living",
    "德国",
    "Alibaba.com",
    "报价",
    "RFQ-0824",
    "LN-04",
    "400",
    "18.50",
    "EUR",
    {
      moq: "300",
      incoterm: "FOB",
      place: "Ningbo",
      payment: "30% deposit",
      expires: day(7),
      followUp: day(),
    },
  ],
  [
    "Harbor & Pine",
    "美国",
    "Shopify",
    "待发货",
    "SH-1046",
    "BK-12",
    "2",
    "45.90",
    "USD",
    { freight: "8", paid: "99.80", shipBy: day(-1), followUp: day() },
  ],
  [
    "Pacific Supply",
    "澳大利亚",
    "Global Sources",
    "样品确认",
    "RFQ-0827",
    "ST-08",
    "30",
    "21",
    "AUD",
    { moq: "100", followUp: day(1) },
  ],
  [
    "Aya Tanaka",
    "日本",
    "Amazon",
    "运输中",
    "AM-5201",
    "LN-04",
    "1",
    "4900",
    "JPY",
    { paid: "4900", carrier: "DHL", tracking: "DEMO-5802", followUp: day(3) },
  ],
  [
    "Maison Atelier",
    "法国",
    "展会",
    "生产",
    "PO-1037",
    "PL-05",
    "1200",
    "6.75",
    "EUR",
    { paid: "2430", shipBy: day(12), followUp: day(2), incoterm: "CIF", place: "Le Havre" },
  ],
  [
    "Lucia Ramos",
    "西班牙",
    "TikTok Shop",
    "售后",
    "TT-0961",
    "LS-06",
    "1",
    "39",
    "EUR",
    { paid: "39", note: "核实包装照片后再回复", followUp: day(-1) },
  ],
];
const initial = cases.map(
  ([title, market, channel, phase, reference, sku, quantity, price, currency, extra], i) => ({
    id: String(i),
    title,
    custom_fields: {
      [field]: {
        ...emptyTrade(i % 2 ? "retail" : "wholesale"),
        market,
        channel,
        phase,
        reference,
        sku,
        quantity,
        price,
        currency,
        ...extra,
      },
    },
  }),
);
function Demo() {
  const [rows, setRows] = useState(initial);
  return (
    <TradeDesk
      rows={rows}
      demo
      create={() => {
        const title = prompt("商机名称")?.trim();
        if (title)
          setRows((items) => [{ id: String(items.length), title, custom_fields: {} }, ...items]);
      }}
      save={async (row, t) =>
        setRows((items) =>
          items.map((r) => (r.id === row.id ? { ...r, custom_fields: { [field]: t } } : r)),
        )
      }
    />
  );
}
createRoot(document.getElementById("root")).render(<Demo />);
