// HTML of the NewebPay sandbox pages (see mock-newebpay.mjs). Look-alikes for demos: none of these is a valid document.
export const STORES = [
  { id: "131386", name: "示範忠孝門市", addr: "臺北市中正區忠孝東路一段1號", tel: "02-2345-0001", city: "臺北市" },
  { id: "131402", name: "示範信義門市", addr: "臺北市信義區松仁路100號", tel: "02-2345-0002", city: "臺北市" },
  { id: "245118", name: "示範板橋門市", addr: "新北市板橋區文化路一段200號", tel: "02-2345-0003", city: "新北市" },
  { id: "310245", name: "示範台中公益門市", addr: "臺中市西區公益路300號", tel: "04-2345-0004", city: "臺中市" },
  { id: "420987", name: "示範高雄中正門市", addr: "高雄市苓雅區中正一路400號", tel: "07-2345-0005", city: "高雄市" },
];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const page = (title, body, css = "") => `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>
*{box-sizing:border-box}body{margin:0;font:15px/1.5 -apple-system,"Segoe UI","Noto Sans TC","PingFang TC",sans-serif;color:#111;background:#f5f5f5}
.sbx{background:#c0392b;color:#fff;font:600 12px ui-monospace,monospace;letter-spacing:.08em;text-align:center;padding:6px}${css}</style></head><body><div class="sbx">SANDBOX · 示範頁面 · 不是真的藍新金流 / ezPay</div>${body}</body></html>`;

export const mpgPage = (order, amt, method, cvscom) => page("Sandbox payment", `<main style="max-width:420px;margin:24px auto;background:#fff;padding:24px;border:1px solid #ddd">
<h1 style="margin:0 0 4px;font-size:20px">藍新金流 · 示範付款頁</h1><p style="color:#666;margin:0 0 16px">Pretend NewebPay payment page</p>
<dl style="display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:0 0 20px"><dt>Order</dt><dd style="margin:0">${esc(order)}</dd><dt>Amount</dt><dd style="margin:0">NT$${amt.toLocaleString("en-US")}</dd><dt>Method</dt><dd style="margin:0">${esc(method)}</dd>${cvscom ? "<dt>Pickup</dt><dd style='margin:0'>store chosen on this page (old CVSCOM flow)</dd>" : ""}</dl>
<form method="post" action="/__pay"><input type="hidden" name="order" value="${esc(order)}"><button style="width:100%;height:46px;border:0;border-radius:23px;background:#111;color:#fff;font-size:15px;cursor:pointer">Pay now (sandbox)</button></form></main>`);

export const pickerPage = (cards, returnUrl) => page("Sandbox store map", `<main style="max-width:480px;margin:0 auto;background:#fff;min-height:100vh;padding:16px">
<h1 style="margin:0 0 4px;font-size:20px">7-ELEVEN 門市選擇（示範）</h1><p style="color:#666;margin:0 0 12px;font-size:13px">Sample store map. Return to: ${esc(returnUrl)}</p>
<input id="q" placeholder="搜尋門市 / 地址 · search" style="width:100%;height:42px;border:1px solid #bbb;padding:0 12px;margin-bottom:12px">
<div id="list">${cards.map((c) => `<form method="post" action="${esc(returnUrl)}" data-store="${esc(c.id)}" data-text="${esc(c.name + c.addr + c.city)}" style="border:1px solid #ddd;margin-bottom:10px;padding:12px;display:flex;justify-content:space-between;gap:12px;align-items:center">
<div><b>${esc(c.name)}</b> <span style="color:#777">#${esc(c.id)}</span><br><span style="font-size:13px;color:#555">${esc(c.addr)}</span><br><span style="font-size:12px;color:#888">${esc(c.tel)}</span></div>
${Object.entries(c.fields).map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join("")}<button style="flex:none;height:38px;padding:0 16px;border:0;background:#111;color:#fff;border-radius:19px;cursor:pointer">選擇 Select</button></form>`).join("")}</div></main>
<script>q.oninput=()=>document.querySelectorAll('[data-store]').forEach(f=>f.style.display=f.dataset.text.toLowerCase().includes(q.value.toLowerCase())?'':'none')</script>`);

// A deterministic barcode look-alike from the text, drawn with plain divs.
const bars = (text) => { let h = 7; const out = []; for (const ch of text + text) { h = (h * 31 + ch.charCodeAt(0)) >>> 0; out.push(1 + (h % 3), 1 + ((h >> 3) % 2)); } return `<div style="display:flex;height:46px;align-items:stretch">${out.map((w, i) => `<i style="width:${w}px;background:${i % 2 ? "#fff" : "#000"}"></i>`).join("")}</div>`; };
const mask = (tel) => String(tel).replace(/^(\d{4})\d{3}(\d{3})$/, "$1***$2");

export const labelPage = (list) => page("Sandbox label", list.length ? `<style>@media print{.sbx,.hint{display:none}body{background:#fff}.lbl{break-inside:avoid;border:1px solid #000!important}}</style>
<p class="hint" style="text-align:center;margin:10px;color:#666">Sample C2C label sheet: print with Ctrl/⌘+P. Not a valid shipping label.</p>
<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px;padding:12px;max-width:1000px;margin:0 auto">${list.map((s) => `<section class="lbl" style="position:relative;background:#fff;border:1px solid #999;padding:14px;overflow:hidden">
<div style="position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;font:700 54px sans-serif;color:rgba(192,57,43,.12);transform:rotate(-24deg)">SAMPLE</div>
<div style="display:flex;justify-content:space-between;font-weight:700"><span>7-ELEVEN 店到店</span><span>${esc(s.lgsType)}</span></div><hr style="border:0;border-top:1px dashed #999;margin:8px 0">
<div style="font-size:13px">收件門市 Pickup store<br><b style="font-size:17px">${esc(s.store?.name ?? "")}</b> <span>#${esc(s.storeId)}</span><br>${esc(s.store?.addr ?? "")}</div><hr style="border:0;border-top:1px dashed #999;margin:8px 0">
<div style="font-size:13px">收件人 Recipient <b>${esc(s.name)}</b> · ${esc(mask(s.tel))}<br>訂單 Order <b>${esc(s.order)}</b><br>寄件代碼 Shipping no. <b>${esc(s.lgsNo ?? "(not issued yet)")}</b></div>
<div style="margin:10px 0 2px">${bars(s.lgsNo ?? s.order)}</div><div style="font:12px ui-monospace,monospace;text-align:center">${esc(s.lgsNo ?? s.order)}</div>
${s.printNo ? `<div style="margin-top:8px;font-size:12px;text-align:center">Kiosk print code <b style="font-size:16px;letter-spacing:.1em">${esc(s.printNo)}</b></div>` : ""}</section>`).join("")}</div>` : `<p style="padding:24px">No shipment found for this order (1109).</p>`);

export const invoicePage = ({ d, result }) => {
  const names = d.ItemName.split("|"), counts = d.ItemCount.split("|"), prices = d.ItemPrice.split("|"), amts = d.ItemAmt.split("|");
  const how = d.CarrierType === "0" ? `手機條碼載具 ${esc(d.CarrierNum)}` : d.CarrierType === "2" ? `會員載具 ${esc(d.CarrierNum)}` : d.LoveCode ? `捐贈 愛心碼 ${esc(d.LoveCode)}` : "索取紙本證明聯";
  const [y, m] = result.CreateTime.split(/[- ]/);
  return page("Sandbox invoice", `<main style="position:relative;max-width:380px;margin:20px auto;background:#fff;padding:22px;border:1px solid #ccc;overflow:hidden">
<div style="position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;font:700 60px sans-serif;color:rgba(192,57,43,.12);transform:rotate(-24deg)">SAMPLE</div>
<h1 style="text-align:center;margin:0;font-size:24px">電子發票證明聯</h1><p style="text-align:center;margin:0;font-size:22px;font-weight:700">${Number(y) - 1911}年${String(Number(m)).padStart(2, "0")}-${String(Number(m) + 1).padStart(2, "0")}月</p>
<p style="text-align:center;margin:0 0 10px;font-size:24px;font-weight:700;letter-spacing:.06em">${esc(result.InvoiceNumber.slice(0, 2))}-${esc(result.InvoiceNumber.slice(2))}</p>
<p style="margin:0;font-size:13px">${esc(result.CreateTime)} · 隨機碼 ${esc(result.RandomNum)} · 總計 ${result.TotalAmt}</p>
<p style="margin:0 0 10px;font-size:13px">賣方 ${esc(result.MerchantID)}${d.BuyerUBN ? ` · 買方 ${esc(d.BuyerUBN)}` : ""}</p>
<table style="width:100%;border-collapse:collapse;font-size:13px">${names.map((n, i) => `<tr><td>${esc(n)}</td><td style="text-align:right">${esc(counts[i])} × ${esc(prices[i])}</td><td style="text-align:right">${esc(amts[i])}</td></tr>`).join("")}</table>
<hr style="border:0;border-top:1px dashed #999;margin:10px 0"><div style="font-size:13px">銷售額 ${esc(d.Amt)} · 稅額 ${esc(d.TaxAmt)} (5%) · <b>合計 ${esc(d.TotalAmt)}</b></div>
<p style="font-size:13px;margin:10px 0 0">買受人 ${esc(d.BuyerName)}<br>${how}</p><p style="font:11px ui-monospace,monospace;color:#777;word-break:break-all;margin:12px 0 0">${esc(result.BarCode)}<br>${esc(result.QRcodeL)}</p></main>`);
};

const MODES = [["prepaid", "Prepaid balance empty (shipment answers 1114)"], ["rejectNext", "Reject the next logistics request (4103)"], ["badhash", "Reply with a wrong hash"], ["slowMs", "Slow replies (4 s)"], ["invoiceError", "Invoices: refuse (INV10012)"], ["badcheck", "Invoices: reply with a wrong CheckCode"]];
const NEXT = [["2", "Store received"], ["5", "Arrived at store"], ["6", "Picked up"]], PROBLEMS = [["11", "Pickup store closed"], ["0_3", "Shipment cancelled"], ["-1", "Returned to merchant"]];
export const consolePage = (st, shop) => page("NewebPay sandbox", `<main style="max-width:980px;margin:0 auto;padding:16px">
<h1 style="margin:6px 0">NewebPay sandbox · 控制台</h1><p style="color:#555;margin-top:0">Shop: ${esc(shop)} · Everything here follows our reading of the manuals. Not real NewebPay / ezPay output.</p>
<h2>Switches</h2><div style="display:flex;flex-wrap:wrap;gap:8px">${MODES.map(([k, l]) => `<form method="post" action="/__mode"><input type="hidden" name="name" value="${k}"><button style="border:1px solid #111;border-radius:18px;padding:6px 14px;background:${st.modes[k] ? "#111" : "#fff"};color:${st.modes[k] ? "#fff" : "#111"};cursor:pointer">${st.modes[k] ? "ON" : "off"} · ${l}</button></form>`).join("")}</div>
<h2>Payments (${st.payments.size})</h2>${[...st.payments].map(([o, p]) => `<div style="background:#fff;border:1px solid #ddd;padding:8px 12px;margin-bottom:6px">${esc(o)} · NT$${p.amt} · ${esc(p.method)} · <b>${p.paid ? "paid" : "waiting"}</b>${p.paid ? "" : `<form method="post" action="/__pay" style="display:inline"><input type="hidden" name="order" value="${esc(o)}"> <button>Pay (no browser)</button></form>`}</div>`).join("") || "<p style='color:#888'>none yet</p>"}
<h2>Shipments (${st.shipments.size})</h2>${[...st.shipments.values()].map((s) => `<div style="background:#fff;border:1px solid #ddd;padding:10px 12px;margin-bottom:8px"><b>${esc(s.order)}</b> → ${esc(s.store?.name ?? s.storeId)} · ${esc(s.lgsNo ?? "no shipping no. yet")} · <b>${esc(s.status)}</b><div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px">${[...NEXT, ...PROBLEMS].map(([r, t]) => `<form method="post" action="/__push"><input type="hidden" name="order" value="${esc(s.order)}"><input type="hidden" name="ret" value="${r}"><input type="hidden" name="text" value="${t}"><button style="border:1px solid ${PROBLEMS.some((p) => p[0] === r) ? "#c0392b" : "#111"};background:#fff;border-radius:14px;padding:3px 10px;cursor:pointer">${r} · ${t}</button></form>`).join("")}</div></div>`).join("") || "<p style='color:#888'>none yet</p>"}
<h2>Invoices (${st.invoices.size})</h2>${[...st.invoices].map(([n, i]) => `<div style="background:#fff;border:1px solid #ddd;padding:8px 12px;margin-bottom:6px"><a href="/invoice/${esc(n)}" target="_blank"><b>${esc(n)}</b></a> · ${esc(i.d.MerchantOrderNo)} · NT$${i.result.TotalAmt}</div>`).join("") || "<p style='color:#888'>none yet</p>"}
<h2>Log</h2><pre style="background:#111;color:#cfc;padding:12px;overflow:auto;max-height:220px">${esc(st.log.join("\n")) || "(empty)"}</pre></main>`);
