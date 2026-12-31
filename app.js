(function () {
  "use strict";
  const D = window.PORTFOLIO;
  const NS = "http://www.w3.org/2000/svg";
  const ALL = D.strategies;

  // ---------- formatting
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (v, cur) => (cur === "INR" ? "₹" : "$") + Math.round(v).toLocaleString(cur === "INR" ? "en-IN" : "en-US");
  const pct = v => v === null || v === undefined ? "—" : (v > 0 ? "+" : "") + v.toFixed(1) + "%";
  const num = v => v === null || v === undefined ? "—" : v.toFixed(2);
  const compact = (v, cur) => {
    const sym = cur === "INR" ? "₹" : "$", a = Math.abs(v);
    if (cur === "INR" && a >= 1e5) return sym + (v / 1e5).toFixed(a >= 1e6 ? 0 : 1) + "L";
    if (a >= 1e3) return sym + (v / 1e3).toFixed(a >= 1e4 ? 0 : 1) + "k";
    return sym + Math.round(v);
  };
  const svgEl = (tag, attrs, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const niceTicks = (lo, hi, n) => {
    const step0 = (hi - lo) / n || 1, mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= step0);
    const out = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(v);
    return out;
  };

  // ---------- the exam: one uniform set of tests per strategy
  const p1 = v => v < 0.001 ? "under 0.1%" : v > 0.999 ? "over 99.9%" : (v * 100).toFixed(1) + "%";
  const gain = v => (v > 0 ? "+" : "") + (v * 100).toFixed(1) + "% (daily returns added up, not compounded)";
  const TESTS = {
    costs: ["Double costs", "Charge about twice the normal costs. Is there still a profit?", v => v === null ? "" : `Result after the extra costs: ${gain(v)}`],
    later: ["Later period", "Does it keep working in the later years?", v => `Sharpe in the later period: ${v.toFixed(2)}`],
    edge: ["Better than noise", "Is the average day above zero by more than chance?", v => `Chance of this with no edge: ${p1(v)}`],
    coin: ["Coin flip", "Let a coin decide the direction. Does the coin do as well?", v => `Coins that did as well: ${p1(v)}`],
    random: ["Random picks", "Same trades on random days, or random stocks. Do they do as well?", v => `Random versions that did as well: ${p1(v)}`],
    tries: ["Number of tries", "Test enough versions and one looks great by luck. Does it beat that?", v => `Confidence it beats the luckiest try: ${p1(v)}`],
    market: ["Not just the market", "Is it more than simply owning the market?", v => `Chance the extra return is luck: ${p1(v)}`],
    late: ["Late entry", "Enter late, as a real person might. How much profit is left?", v => v < 0 ? "Profit turns into a loss" : `Profit kept: ${Math.round(v * 100)}%`],
    bestdays: ["Without the 10 best days", "Take away the ten best days. Is it still profitable?", v => `Result without them: ${gain(v)}`],
    years: ["Most years positive", "How many calendar years made money?", v => `Years with a profit: ${Math.round(v * 100)}%`],
    range: ["Pessimistic case", "Reshuffle history many times. Is even a bad draw above zero?", v => `Low-end Sharpe: ${v.toFixed(2)}`],
    settings: ["Sibling settings", "Change the settings a little. Do the siblings also work?", v => `Siblings with a profit: ${Math.round(v * 100)}%`],
    sides: ["Both directions", "Do buying and selling both earn?", v => `Weaker side: ${gain(v)}`],
    prices: ["Real prices", "Do its entry prices also exist at a second price source?", v => `Entries that match: ${(v * 100).toFixed(1)}%`],
    leak: ["No peeking", "Delete the future and run again. Do the past trades stay the same?", v => v === 0 ? "Nothing changed, and a deliberate cheater was caught" : "Past results changed"],
  };
  const VERDICTS = {
    "Still standing": ["standing", "Passed every key test and was not beaten by the number-of-tries test. Not proven."],
    "Unproven": ["unproven", "Made money, but a key test was weak, not possible, or it could be the luckiest of many tries."],
    "No edge shown": ["noedge", "Lost money or failed a key test: double costs, later period, noise, or the luck test."],
  };
  const passed = s => s.exam.tests.filter(t => t.s === "pass").length;
  const ran = s => s.exam.tests.filter(t => t.s !== "not run").length;
  const badge = s => `<span class="verdict vd-${VERDICTS[s.exam.verdict][0]}">${esc(s.exam.verdict)}</span>`;
  const days = n => n === 1 ? "1 day" : n.toLocaleString("en-US") + " days";
  function examHtml(s) {
    const by = Object.fromEntries(s.exam.tests.map(t => [t.k, t])), f = s.exam.facts;
    const rows = Object.keys(TESTS).filter(k => by[k]).map(k => {
      const t = by[k], [name, , say] = TESTS[k];
      const text = t.s === "not run" ? t.w : [t.v === null ? "" : say(t.v), t.w].filter(Boolean).join(". ");
      return `<li class="t-${t.s.replace(" ", "-")}"><span class="mark">${t.s}</span><b>${name}</b><span>${esc(text)}</span></li>`;
    }).join("");
    const facts = [`Longest wait for a new high: ${days(f.wait_days)}`, `Longest run of losing days: ${f.losing_run}`,
      f.best_year_share === null ? "" : `Best year made ${Math.round(f.best_year_share * 100)}% of the profit`,
      f.market_sharpe === null ? "" : `Owning the market over the same dates: Sharpe ${f.market_sharpe.toFixed(2)}, this strategy ${f.sharpe.toFixed(2)}`];
    return `<section class="exam"><h3>${badge(s)} ${passed(s)} of ${ran(s)} tests passed</h3>
      <p>${s.exam.capped ? esc(s.exam.capped) + ", and this exam cannot overrule it." : VERDICTS[s.exam.verdict][1]}</p><ul class="results">${rows}</ul>
      <ul class="facts">${facts.filter(Boolean).map(x => `<li>${esc(x)}</li>`).join("")}</ul></section>`;
  }
  document.getElementById("test-guide").innerHTML = Object.values(TESTS).map(([n, q]) => `<div><dt>${n}</dt><dd>${q}</dd></div>`).join("");
  document.getElementById("verdicts").innerHTML = Object.entries(VERDICTS).map(([n, [c, d]]) =>
    `<div><dt><span class="verdict vd-${c}">${n}</span> <b>${ALL.filter(s => s.exam.verdict === n).length}</b></dt><dd>${d}</dd></div>`).join("");

  // ---------- full chart with crosshair tooltip
  function drawChart(box, s) {
    const W = 560, H = 220, m = { l: 54, r: 12, t: 10, b: 24 };
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img",
      "aria-label": `${s.name} equity curve, ${s.stats.start} to ${s.stats.end}` }, box);
    const t = s.curve.t.map(d => new Date(d).getTime()), v = s.curve.v, b = s.curve.b;
    const all = (b ? v.concat(b) : v).concat([s.capital]);
    let lo = Math.min(...all), hi = Math.max(...all);
    const pad = (hi - lo) * 0.06 || 1; lo -= pad; hi += pad;
    const span = (t[t.length - 1] - t[0]) || 1;
    const x = d => m.l + (d - t[0]) / span * (W - m.l - m.r);
    const y = val => m.t + (hi - val) / (hi - lo) * (H - m.t - m.b);
    const ax = svgEl("g", { class: "axis" }, svg);
    niceTicks(lo, hi, 4).forEach(tv => {
      svgEl("line", { class: "grid-line", x1: m.l, x2: W - m.r, y1: y(tv), y2: y(tv) }, ax);
      svgEl("text", { x: m.l - 8, y: y(tv) + 4, "text-anchor": "end" }, ax).textContent = compact(tv, s.currency);
    });
    svgEl("line", { class: "base-line", x1: m.l, x2: W - m.r, y1: y(s.capital), y2: y(s.capital) }, svg);
    const y0 = new Date(t[0]).getFullYear(), y1 = new Date(t[t.length - 1]).getFullYear();
    if (span > 400 * 864e5) {
      const every = Math.max(1, Math.ceil((y1 - y0) / 6));
      for (let yr = y0 + 1; yr <= y1; yr += every)
        svgEl("text", { x: x(new Date(yr, 0, 1).getTime()), y: H - 6, "text-anchor": "middle" }, ax).textContent = yr;
    } else {
      [0, Math.floor(t.length / 2), t.length - 1].forEach((i, k) => {
        svgEl("text", { x: x(t[i]), y: H - 6, "text-anchor": ["start", "middle", "end"][k] }, ax)
          .textContent = new Date(t[i]).toLocaleString("en-US", { month: "short", year: "2-digit" });
      });
    }
    const path = arr => arr.map((val, i) => (i ? "L" : "M") + x(t[i]).toFixed(1) + "," + y(val).toFixed(1)).join("");
    if (b) svgEl("path", { d: path(b), fill: "none", stroke: "var(--bench)", "stroke-width": 1.5 }, svg);
    svgEl("path", { d: path(v), fill: "none", stroke: "var(--series-1)", "stroke-width": 2, "stroke-linejoin": "round" }, svg);
    const cross = svgEl("line", { y1: m.t, y2: H - m.b, stroke: "var(--ink-2)", "stroke-width": 1, opacity: 0 }, svg);
    const dot = svgEl("circle", { r: 4, fill: "var(--series-1)", stroke: "var(--surface)", "stroke-width": 2, opacity: 0 }, svg);
    const hit = svgEl("rect", { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: "transparent" }, svg);
    const tip = document.createElement("div"); tip.className = "tip"; box.appendChild(tip);
    hit.addEventListener("pointermove", ev => {
      const r = svg.getBoundingClientRect();
      const tx = t[0] + ((ev.clientX - r.left) / r.width * W - m.l) / (W - m.l - m.r) * span;
      let i = 0, best = Infinity;
      t.forEach((d, k) => { const dd = Math.abs(d - tx); if (dd < best) { best = dd; i = k; } });
      cross.setAttribute("x1", x(t[i])); cross.setAttribute("x2", x(t[i])); cross.setAttribute("opacity", .5);
      dot.setAttribute("cx", x(t[i])); dot.setAttribute("cy", y(v[i])); dot.setAttribute("opacity", 1);
      const date = new Date(t[i]).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
      tip.innerHTML = `<b>${date}</b><br>Strategy ${money(v[i], s.currency)}` + (b ? `<br>${esc(s.benchmark)} ${money(b[i], s.currency)}` : "");
      const left = x(t[i]) / W * r.width;
      tip.style.left = Math.min(Math.max(left + 12, 0), r.width - tip.offsetWidth) + "px";
      tip.style.top = "8px"; tip.style.opacity = 1;
    });
    hit.addEventListener("pointerleave", () => { tip.style.opacity = 0; cross.setAttribute("opacity", 0); dot.setAttribute("opacity", 0); });
  }

  function spark(s) {
    const v = s.curve.v, W = 110, H = 28;
    let lo = Math.min(...v, s.capital), hi = Math.max(...v, s.capital);
    if (hi === lo) hi = lo + 1;
    const pts = v.map((val, i) => `${(i / Math.max(1, v.length - 1) * W).toFixed(1)},${(H - 2 - (val - lo) / (hi - lo) * (H - 4)).toFixed(1)}`);
    const col = v[v.length - 1] >= s.capital ? "var(--series-1)" : "var(--neg)";
    return `<svg class="spark" viewBox="0 0 ${W} ${H}" aria-hidden="true"><polyline points="${pts.join(" ")}" fill="none" stroke="${col}" stroke-width="1.5"/></svg>`;
  }

  // ---------- card (featured + detail dialog)
  function card(s, el, heading) {
    const st = s.stats, final = s.curve.v[s.curve.v.length - 1];
    const kpi = (label, val, cls) => `<div class="kpi"><div class="v ${cls || ""}">${val}</div><div class="l">${label}</div></div>`;
    const lab = s.lab && s.lab !== "NONE" ? `<span class="chip">Earlier lab review: ${esc(s.lab)}, ${esc(s.lab_checks)}</span>` : "";
    el.innerHTML =
      `<${heading} class="detail-h" id="${heading === "h3" ? "" : "d-name"}">${esc(s.name)}</${heading}>
       <div class="chips"><span class="chip">${esc(s.market)}</span><span class="chip">${esc(s.origin)}</span>
         <span class="chip">${st.start} – ${st.end}</span><span class="chip">Start ${money(s.capital, s.currency)}</span>${lab}</div>
       <div class="kpis">
         ${kpi("Total return", pct(st.total_return_pct), st.total_return_pct >= 0 ? "pos" : "neg")}
         ${kpi("CAGR", pct(st.cagr_pct))}
         ${kpi("Max drawdown", st.max_dd_pct === null ? "—" : st.max_dd_pct.toFixed(1) + "%", "neg")}
         ${kpi("Sharpe", num(st.sharpe))}
         ${kpi("End value", money(final, s.currency))}
       </div><div class="chart"></div>`;
    drawChart(el.querySelector(".chart"), s);
    if (s.curve.b) {
      const lg = document.createElement("div"); lg.className = "legend";
      lg.innerHTML = `<span><i style="background:var(--series-1)"></i>Strategy</span><span><i style="background:var(--bench)"></i>${esc(s.benchmark)} (CAGR ${pct(st.benchmark_cagr_pct)})</span>`;
      el.appendChild(lg);
    }
    if (heading === "h2") el.insertAdjacentHTML("beforeend", examHtml(s));
    else el.insertAdjacentHTML("beforeend", `<button type="button" class="exam-link" data-open="${s.id}">${badge(s)} ${passed(s)} of ${ran(s)} tests passed. See the tests</button>`);
    const yrs = Object.entries(st.yearly);
    const det = document.createElement("details");
    det.innerHTML = `<summary>Yearly returns${st.trades ? " · " + st.trades.toLocaleString() + " trades" : ""}</summary>
      <table class="yr"><tr><th>Year</th><th>Return</th></tr>${yrs.map(([y, r]) =>
        `<tr><td>${y}</td><td class="${r >= 0 ? "pos" : "neg"}">${pct(r)}</td></tr>`).join("")}</table>`;
    el.appendChild(det);
  }

  // ---------- header totals + featured
  const wins = ALL.filter(s => s.stats.total_return_pct > 0).length;
  document.getElementById("totals").innerHTML =
    `<div><b>${ALL.length}</b><span>strategies tested</span></div>
     <div><b class="pos">${wins}</b><span>profitable</span></div>
     <div><b class="neg">${ALL.length - wins}</b><span>losing</span></div>
     <div><b>${new Set(ALL.map(s => s.group)).size}</b><span>research areas</span></div>`;
  document.getElementById("built").textContent = "Updated " + D.built + ".";
  const fg = document.getElementById("featured");
  D.featured.forEach(s => { const c = document.createElement("article"); c.className = "card"; fg.appendChild(c); card(s, c, "h3"); });

  // ---------- filters
  const state = { group: "All", result: "All", origin: "All", verdict: "All", q: "", sort: "ret", dir: -1 };
  function seg(id, key, options) {
    const box = document.getElementById(id);
    options.forEach(o => {
      const btn = document.createElement("button");
      btn.type = "button"; btn.textContent = o; btn.setAttribute("aria-pressed", String(o === state[key]));
      btn.addEventListener("click", () => {
        state[key] = o;
        box.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === btn)));
        render();
      });
      box.appendChild(btn);
    });
  }
  function select(id, key, label, options) {
    const el = document.getElementById(id);
    el.innerHTML = [`<option value="All">${label}: all</option>`].concat(options.map(o => `<option>${esc(o)}</option>`)).join("");
    el.addEventListener("change", () => { state[key] = el.value; render(); });
  }
  seg("f-group", "group", ["All"].concat([...new Set(ALL.map(s => s.group))]));
  seg("f-result", "result", ["All", "Profit", "Loss"]);
  select("f-origin", "origin", "Origin", [...new Set(ALL.map(s => s.origin))]);
  select("f-verdict", "verdict", "Verdict", Object.keys(VERDICTS));
  document.getElementById("f-search").addEventListener("input", e => { state.q = e.target.value.toLowerCase(); render(); });

  const key = {
    name: s => s.name.toLowerCase(), group: s => s.group, period: s => s.curve.t[0], ret: s => s.stats.total_return_pct,
    cagr: s => s.stats.cagr_pct, dd: s => s.stats.max_dd_pct, sharpe: s => s.stats.sharpe,
    trades: s => s.stats.trades, verdict: s => Object.keys(VERDICTS).indexOf(s.exam.verdict), passed: s => passed(s) / ran(s),
  };
  document.querySelectorAll(".list th[data-k]").forEach(th => th.addEventListener("click", () => {
    const k = th.dataset.k;
    state.dir = state.sort === k ? -state.dir : (["name", "group", "period", "verdict"].includes(k) ? 1 : -1);
    state.sort = k; render();
  }));

  const tbody = document.querySelector("#list tbody");
  function render() {
    const rows = ALL.filter(s =>
      (state.group === "All" || s.group === state.group) &&
      (state.result === "All" || (state.result === "Profit") === (s.stats.total_return_pct > 0)) &&
      (state.origin === "All" || s.origin === state.origin) &&
      (state.verdict === "All" || s.exam.verdict === state.verdict) &&
      (!state.q || s.name.toLowerCase().includes(state.q)));
    const f = key[state.sort];
    rows.sort((a, b) => {
      const va = f(a), vb = f(b);
      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;
      return (va > vb ? 1 : va < vb ? -1 : 0) * state.dir;
    });
    document.querySelectorAll(".list th[data-k]").forEach(th =>
      th.setAttribute("aria-sort", th.dataset.k === state.sort ? (state.dir > 0 ? "ascending" : "descending") : "none"));
    const w = rows.filter(s => s.stats.total_return_pct > 0).length;
    document.getElementById("count").textContent = `${rows.length} shown · ${w} profitable · ${rows.length - w} losing`;
    tbody.innerHTML = rows.map(s => {
      const st = s.stats;
      return `<tr tabindex="0" data-id="${s.id}">
        <td class="l name">${esc(s.name)}<small>${esc(s.group)} · ${esc(s.market)} · ${esc(s.origin)}</small></td>
        <td class="l hide-s">${st.start} – ${st.end}</td>
        <td class="${st.total_return_pct >= 0 ? "pos" : "neg"}">${pct(st.total_return_pct)}</td>
        <td class="hide-s">${pct(st.cagr_pct)}</td>
        <td class="neg">${st.max_dd_pct === null ? "—" : st.max_dd_pct.toFixed(1) + "%"}</td>
        <td class="hide-s">${num(st.sharpe)}</td>
        <td class="hide-s">${st.trades ? st.trades.toLocaleString() : "—"}</td>
        <td class="l">${badge(s)}</td>
        <td class="hide-s">${passed(s)} of ${ran(s)}</td>
        <td>${spark(s)}</td></tr>`;
    }).join("");
  }
  render();

  // ---------- detail dialog
  const dlg = document.getElementById("detail"), body = document.getElementById("d-body");
  const open = id => { const s = ALL.find(x => x.id === id); body.innerHTML = ""; dlg.showModal(); card(s, body, "h2"); };
  tbody.addEventListener("click", e => { const tr = e.target.closest("tr"); if (tr) open(+tr.dataset.id); });
  tbody.addEventListener("keydown", e => { if (e.key === "Enter") { const tr = e.target.closest("tr"); if (tr) open(+tr.dataset.id); } });
  fg.addEventListener("click", e => { const k = e.target.closest("[data-open]"); if (k) open(+k.dataset.open); });
  document.getElementById("d-close").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
})();
