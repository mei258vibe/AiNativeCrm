"use client";
import { useMemo, useRef, useState } from "react";
import {
  calculate,
  isOrder,
  balancesByCurrency,
  readTrade,
  field,
  flows,
  currencies,
  terms,
  issues,
  validate,
  draft,
  emptyTrade,
  day,
  type Trade,
} from "../../lib/trade/model";
import "./trade.css";

export type Row = {
  id: string;
  title: string;
  updated_at: string;
  custom_fields: Record<string, unknown>;
};
type Props = {
  rows: Row[];
  save: (row: Row, t: Trade) => Promise<void>;
  create?: () => void;
  demo?: boolean;
};
function amount(t: Trade) {
  try {
    return calculate(t);
  } catch {
    return { total: "检查金额", balance: "—", unpaid: 0 };
  }
}
export function TradeDesk({ rows, save, create, demo }: Props) {
  const [search, setSearch] = useState(""),
    [view, setView] = useState("全部"),
    [active, setActive] = useState<Row | null>(null);
  const [data, set] = useState(emptyTrade()),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [toast, say] = useState(""),
    [en, lang] = useState(true);
  const phases = useRef<Partial<Record<Trade["kind"], string>>>({});
  const original = readTrade(active?.custom_fields?.[field]) ?? emptyTrade();
  function closeEditor() {
    if (busy) return;
    if (JSON.stringify(original) !== JSON.stringify(data) && !window.confirm("放弃未保存的修改？"))
      return;
    setActive(null);
  }
  const today = day();
  const list = useMemo(
    () =>
      rows.map((row) => {
        const t = readTrade(row.custom_fields?.[field]);
        const money = t && amount(t);
        const flags = t ? issues(t, today) : [];
        if (money?.total === "检查金额" && !flags.includes("检查金额")) flags.push("检查金额");
        const unpaid = t && isOrder(t) ? (money?.unpaid ?? 0) : 0;
        return { row, t, flags, money, unpaid, currency: t?.currency ?? "" };
      }),
    [rows, today],
  );
  const filters = ["全部", "外贸 B2B", "跨境电商", "待处理", "待收款", "未分类"];
  const match = (item: (typeof list)[number], v: string) =>
    v === "全部" ||
    (v === "待收款"
      ? item.unpaid > 0
      : v === "待处理"
        ? item.flags.length > 0
        : v === "未分类"
          ? !item.t
          : item.t?.kind === (v === "外贸 B2B" ? "wholesale" : "retail"));
  const filtered = list
    .filter(
      (i) =>
        match(i, view) &&
        [
          i.row.title,
          i.t?.market,
          i.t?.sku,
          i.t?.reference,
          i.t?.tracking,
          i.t?.channel,
          i.currency,
        ]
          .join(" ")
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
    )
    .sort((x, y) => Number(!!y.flags.length) - Number(!!x.flags.length));
  const balances = balancesByCurrency(filtered);
  const current =
    data.kind === "retail"
      ? { ...data, moq: "", expires: "", payment: "", place: "", incoterm: "待确认" }
      : data;
  const summary = amount(current);
  function control(key: keyof Trade, label: string, options?: string[], type = "text") {
    const props = {
      "aria-label": label,
      value: data[key],
      onChange: (e: { target: { value: string } }) => {
        fail("");
        set({ ...data, [key]: e.target.value });
      },
    };
    return (
      <label>
        {label}
        {options ? (
          <select {...props}>
            {options.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        ) : (
          <input type={type} maxLength={key === "note" ? 400 : 90} {...props} />
        )}
      </label>
    );
  }
  let preview = "",
    problem = "";
  try {
    preview = draft(current, en);
  } catch (e) {
    problem = (e as Error).message;
  }
  const retail = data.kind === "retail";
  const stats = [
    ["外贸商机", list.filter((x) => x.t?.kind === "wholesale").length],
    ["电商订单", list.filter((x) => x.t?.kind === "retail").length],
    ["跟进到期", list.filter((x) => x.flags.some((f) => f.includes("跟进"))).length],
    ["需处理", list.filter((x) => x.flags.length).length],
  ];
  return (
    <section className="tradeDesk">
      <div className="tdHead">
        <div>
          <small>GLOBAL SALES　 /　 {day()}</small>
          <h2>跨境业务台</h2>
        </div>
        {create && (
          <button className="tdPrimary" onClick={create}>
            ＋ 新增商机
          </button>
        )}
      </div>
      {demo && (
        <div className="tdDemo">本地演示 · 虚构数据，刷新后重置。请勿输入真实客户资料。</div>
      )}
      <div className="tdStats">
        {stats.map(([k, n]) => (
          <div key={k}>
            <span>{k}</span>
            <strong>{n}</strong>
          </div>
        ))}
      </div>
      <div className="tdBar">
        <div>
          {filters.map((v) => (
            <button key={v} aria-pressed={v === view} onClick={() => setView(v)}>
              {v}
            </button>
          ))}
        </div>
        <input
          aria-label="搜索跨境商机"
          placeholder="客户、市场、渠道、币种、SKU 或单号"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="tdBalances" aria-live="polite">
        当前结果未收
        {balances.length ? balances.map((x) => <strong key={x}>{x}</strong>) : " · 暂无已核算余额"}
        <span>含电商订单及合同确认后的外贸订单，按原币种统计</span>
      </div>
      {toast && <p role="status">{toast}</p>}
      <div className="tdGrid">
        <div className="tdRow tdTitles">
          {["商机 / 业务编号", "市场 / 渠道", "业务阶段", "交易额 / 未收", "下次跟进", "操作"].map(
            (s) => (
              <span key={s}>{s}</span>
            ),
          )}
        </div>
        {filtered.map(({ row, t, flags, money }) => (
          <div className="tdRow" key={row.id}>
            <div>
              <b>{row.title}</b>
              <small>{[t?.reference, t?.sku].filter(Boolean).join(" · ") || "尚未建档"}</small>
            </div>
            <div>
              {t?.market || "—"}
              <small>{t?.channel || "—"}</small>
            </div>
            <div>
              <span className="tdPill">{t?.phase || "未分类"}</span>
              <small>{t?.kind === "retail" ? "电商订单" : t ? "外贸 B2B" : ""}</small>
            </div>
            <div>
              {money?.total ?? "—"}
              <small>
                {t && money ? (isOrder(t) ? "未收 " + money.balance : "合同前估价") : ""}
              </small>
            </div>
            <div>
              {t?.followUp || "—"}
              <small className="tdAlert">{flags.join(" · ")}</small>
            </div>
            <button
              onClick={() => {
                say("");
                fail("");
                phases.current = {};
                setActive(row);
                set(t ?? emptyTrade());
              }}
            >
              {t ? "跟进 →" : "建档 +"}
            </button>
          </div>
        ))}
        {!filtered.length && <p>暂无匹配商机。可切换到全部、清空搜索或新增商机。</p>}
      </div>
      <p>按当前漏斗统计，金额保留原币种。业务阶段独立于销售漏斗，保存不会标记成交或向客户发信。</p>
      {active && (
        <dialog
          aria-label="跨境业务资料"
          className="tdDialog"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={(e) => {
            e.preventDefault();
            closeEditor();
          }}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy || !active) return;
              if (
                retail &&
                original.kind === "wholesale" &&
                active.custom_fields?.[field] &&
                !window.confirm("改为电商订单将移除外贸报价条件，确认保存？")
              )
                return;
              fail("");
              wait(true);
              try {
                validate(current);
                await save(active, current);
                setActive(null);
                say("已保存 · " + active.title);
              } catch {
                fail("保存失败，请检查权限或重新打开最新记录。");
              } finally {
                wait(false);
              }
            }}
          >
            <div className="tdTop">
              <h3>{active.title}</h3>
              <button type="button" disabled={busy} onClick={closeEditor}>
                关闭
              </button>
            </div>
            <fieldset disabled={busy}>
              <div className="tdSwitch">
                {(["wholesale", "retail"] as const).map((k) => (
                  <button
                    type="button"
                    key={k}
                    aria-pressed={data.kind === k}
                    onClick={() => {
                      if (data.kind === k) return;
                      phases.current[data.kind] = data.phase;
                      fail("");
                      set({ ...data, kind: k, phase: phases.current[k] ?? flows[k][0]! });
                    }}
                  >
                    {k === "retail" ? "跨境电商" : "外贸 B2B"}
                  </button>
                ))}
              </div>
              <div className="tdFields">
                {control("market", "目的市场 *")}
                {control("channel", "获客渠道 / 平台")}
                {control("reference", retail ? "平台订单号" : "询盘 / 报价编号")}
                {control("phase", "业务阶段", flows[data.kind])}
                {control("sku", "商品 SKU *")}
                {control("quantity", "数量")}
                {!retail && (
                  <>
                    {control("moq", "起订量 MOQ")}
                    {control("expires", "报价有效期", undefined, "date")}
                    {control("incoterm", "贸易术语", terms)}
                    {control("place", "指定港口 / 地点")}
                    {control("payment", "付款条件")}
                  </>
                )}
                {control("currency", "交易币种（不换算）", currencies)}
                {control("price", "单价")}
                {control("freight", "另计运费")}
                {control("discount", "折扣金额")}
                {control("paid", "已收款")}
              </div>
              <div className="tdTotal">
                {isOrder(data) ? (
                  <>
                    合计 {summary.total}　 未收 {summary.balance}
                  </>
                ) : (
                  <>合同前估价 {summary.total}</>
                )}
              </div>
              <div className="tdFields">
                {control("shipBy", "计划发货日", undefined, "date")}
                {control("followUp", "下次跟进", undefined, "date")}
                {control("carrier", "承运商")}
                {control("tracking", "物流单号")}
              </div>
              {control("note", "内部跟进备注")}
              <p className="tdAlert">{issues(data).join(" · ")}</p>
              <div className="tdTop">
                <b>客户草稿 · 点击文本全选</b>
                <button type="button" onClick={() => lang(!en)}>
                  {en ? "切换中文" : "切换英文"}
                </button>
              </div>
              <textarea
                readOnly
                aria-label="客户草稿"
                onClick={(e) => e.currentTarget.select()}
                value={preview}
                rows={4}
              />
            </fieldset>
            <footer>
              <span role="alert">{problem || error}</span>
              <button className="tdPrimary" disabled={!!problem || busy}>
                {busy ? "保存中…" : "保存业务资料"}
              </button>
            </footer>
          </form>
        </dialog>
      )}
    </section>
  );
}
