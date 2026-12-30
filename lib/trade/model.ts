export const field = "cross_border_v1";
export const flows = {
  wholesale: ["询盘", "样品确认", "报价", "合同确认", "生产", "发运", "完成"],
  retail: ["待付款", "待发货", "运输中", "已签收", "售后", "完成"],
};
export const currencies = ["USD", "EUR", "GBP", "CNY", "CAD", "AUD", "HKD", "SGD", "BRL", "JPY"];
export const terms = [
  "待确认",
  "EXW",
  "FCA",
  "FOB",
  "CFR",
  "CIF",
  "CPT",
  "CIP",
  "DAP",
  "DPU",
  "DDP",
  "FAS",
];
export function emptyTrade(kind: keyof typeof flows = "wholesale") {
  return {
    kind,
    phase: flows[kind][0]!,
    market: "",
    channel: "",
    reference: "",
    sku: "",
    quantity: "1",
    price: "",
    currency: "USD",
    freight: "",
    paid: "",
    discount: "",
    incoterm: "待确认",
    place: "",
    moq: "",
    expires: "",
    payment: "",
    carrier: "",
    tracking: "",
    shipBy: "",
    followUp: "",
    note: "",
  };
}
export type Trade = ReturnType<typeof emptyTrade>;
export function day(delta = 0) {
  const d = new Date();
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() + delta))
    .toISOString()
    .slice(0, 10);
}
export function readTrade(input: unknown): Trade | null {
  if (!input || typeof input !== "object") return null;
  const obj = input as Record<string, unknown>;
  if (obj.kind !== "wholesale" && obj.kind !== "retail") return null;
  const trade = emptyTrade(obj.kind);
  for (const k of Object.keys(trade) as (keyof Trade)[]) {
    const v = obj[k];
    if (k !== "kind" && typeof v === "string") trade[k] = v;
  }
  return trade;
}
export function calculate(t: Trade) {
  if (!currencies.includes(t.currency)) throw Error("请选择币种");
  const factor = t.currency === "JPY" ? 1 : 100;
  function units(v: string) {
    if (!v) return 0;
    if (!(factor === 1 ? /^\d{1,10}$/ : /^\d{1,10}(\.\d{1,2})?$/).test(v))
      throw Error("请检查金额，日元为整数，其他币种最多两位小数");
    const [whole, decimal = ""] = v.split(".");
    return Number(whole) * factor + Number(decimal.padEnd(2, "0"));
  }
  if (!/^[1-9]\d{0,6}$/.test(t.quantity)) throw Error("数量须为 1 至 9999999 的整数");
  if (t.moq && !/^[1-9]\d{0,6}$/.test(t.moq)) throw Error("起订量须为正整数");
  const gross = units(t.price) * Number(t.quantity) + units(t.freight);
  const total = gross - units(t.discount),
    paid = units(t.paid);
  if (!Number.isSafeInteger(gross)) throw Error("金额超过计算范围");
  if (!t.price && (gross || paid || total)) throw Error("请先填写单价");
  if (total < 0 || paid > total) throw Error("折扣或已收款超出金额");
  const fmt = (v: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: t.currency,
      currencyDisplay: "code",
    }).format(v / factor);
  return {
    total: t.price ? fmt(total) : "待报价",
    balance: t.price ? fmt(total - paid) : "—",
    unpaid: total - paid,
    totalMinor: total,
  };
}
export function issues(t: Trade, today = day()) {
  const list: string[] = [];
  if (t.phase === "完成") return list;
  if (t.followUp && t.followUp <= today) list.push(t.followUp === today ? "今日跟进" : "跟进逾期");
  if (t.kind === "wholesale") {
    if (t.phase === "报价") {
      if (!t.expires) list.push("缺少报价有效期");
      if (t.incoterm === "待确认") list.push("待确认贸易术语");
      if (!(+t.price > 0)) list.push("待核定单价");
      else {
        try {
          if (!calculate(t).totalMinor) list.push("报价合计为零");
        } catch {
          list.push("检查金额");
        }
      }
    }
    if (t.moq && +t.quantity < +t.moq) list.push("低于起订量");
    if (t.phase === "报价" && t.expires && t.expires < today) list.push("报价已过期");
    if (t.incoterm !== "待确认" && !t.place.trim()) list.push("缺少指定地点");
  }
  if (t.shipBy && t.shipBy < today && ["待发货", "生产", "合同确认"].includes(t.phase))
    list.push("发货逾期");
  if (["运输中", "发运"].includes(t.phase) && !t.tracking.trim()) list.push("待补运单");
  return list;
}
export function validate(t: Trade) {
  if (!t.market.trim() || !t.sku.trim()) throw Error("请填写目的市场和商品 SKU");
  if (!flows[t.kind]?.includes(t.phase) || !terms.includes(t.incoterm))
    throw Error("请选择业务阶段和贸易术语");
  for (const d of [t.followUp, t.expires, t.shipBy]) {
    if (
      d &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(d) ||
        !Number.isFinite(Date.parse(d)) ||
        new Date(d).toISOString().slice(0, 10) !== d)
    )
      throw Error("日期无效");
  }
  calculate(t);
}
export function draft(t: Trade, en: boolean, today = day()) {
  validate(t);
  const summary =
    (t.reference ? " #" + t.reference : "") +
    " (" +
    t.sku +
    " × " +
    t.quantity +
    " · " +
    t.market +
    ")\n";
  if (t.kind === "retail") {
    const shipped = ["运输中", "已签收", "完成"].includes(t.phase) && t.tracking.trim();
    const text =
      t.phase === "售后"
        ? en
          ? "Please share details of the issue so we can review it."
          : "请补充问题详情，方便我们核查。"
        : shipped
          ? (en ? "Tracking: " : "物流单号：") + [t.carrier, t.tracking].filter(Boolean).join(" ")
          : en
            ? "We will confirm the latest order status with you."
            : "我们会核对订单状态并回复您。";
    return (en ? "Hello, regarding your order" : "您好，关于您的订单") + summary + text;
  }
  const quote =
    t.phase === "报价" &&
    t.price &&
    +t.price > 0 &&
    calculate(t).totalMinor > 0 &&
    t.expires >= today &&
    t.incoterm !== "待确认" &&
    t.place.trim() &&
    +t.quantity >= +t.moq;
  const body = quote
    ? (en ? "Proposed total: " : "参考总价：") +
      calculate(t).total +
      " · " +
      t.incoterm +
      " " +
      t.place +
      "\n" +
      (en ? "Valid through " : "有效期至 ") +
      t.expires +
      (t.payment ? " · " + t.payment : "")
    : en
      ? "Could you confirm the quantity, destination and preferred shipping terms before we quote?"
      : "请确认采购数量、目的地和贸易术语，以便核价。";
  return (en ? "Hello, regarding your inquiry" : "您好，关于您的询盘") + summary + body;
}

export function isOrder(t: Trade) {
  return (
    flows[t.kind].includes(t.phase) &&
    (t.kind === "retail" || ["合同确认", "生产", "发运", "完成"].includes(t.phase))
  );
}

export function balancesByCurrency(rows: { currency: string; unpaid: number }[]) {
  const sums = new Map<string, bigint>();
  for (const { currency, unpaid } of rows) {
    if (unpaid > 0) sums.set(currency, (sums.get(currency) ?? 0n) + BigInt(unpaid));
  }
  return Array.from(sums, ([currency, value]) => {
    const amount =
      currency === "JPY"
        ? value.toLocaleString("en-US")
        : (value / 100n).toLocaleString("en-US") + "." + String(value % 100n).padStart(2, "0");
    return currency + " " + amount;
  });
}
