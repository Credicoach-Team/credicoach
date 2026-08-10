import React, { useState, useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { T, fmt, fmtK } from "../utils/theme";

export default function Markets({ user }) {
  const [filter, setFilter] = useState("All");
  const [sortBy, setSortBy] = useState("Score");
  const [sel, setSel] = useState(null);

  // ---- Bank data ----
  // NOTE: Rates/criteria below are illustrative placeholders, not live rates.
  // Swap this array for a real API/feed before treating it as source of truth.
  const lenders = [
    { id: 1, logo: "🏦", name: "HDFC Bank", type: "Personal", rate: 10.5, max: 4000000, speed: "24 hrs", minCibil: 700, minSalary: 25000, tenureYrs: 5, processingFee: 2.0, score: 94 },
    { id: 2, logo: "🏛", name: "SBI Home Loan", type: "Home", rate: 8.4, max: 50000000, speed: "5 days", minCibil: 650, minSalary: 30000, tenureYrs: 30, processingFee: 0.35, score: 97 },
    { id: 3, logo: "⚡", name: "Bajaj Finserv", type: "Personal", rate: 11.9, max: 2500000, speed: "2 hrs", minCibil: 640, minSalary: 15000, tenureYrs: 5, processingFee: 2.5, score: 86 },
    { id: 4, logo: "🔷", name: "ICICI Bank", type: "Personal", rate: 10.75, max: 3000000, speed: "48 hrs", minCibil: 720, minSalary: 30000, tenureYrs: 5, processingFee: 2.25, score: 91 },
    { id: 5, logo: "🏠", name: "LIC Housing", type: "Home", rate: 8.65, max: 30000000, speed: "7 days", minCibil: 660, minSalary: 35000, tenureYrs: 25, processingFee: 0.5, score: 93 },
    { id: 6, logo: "🔶", name: "Axis Bank", type: "Car", rate: 9.2, max: 2000000, speed: "24 hrs", minCibil: 700, minSalary: 20000, tenureYrs: 7, processingFee: 1.0, score: 89 },
    { id: 7, logo: "🚀", name: "KreditBee", type: "Personal", rate: 17.0, max: 400000, speed: "10 min", minCibil: 580, minSalary: 10000, tenureYrs: 2, processingFee: 3.5, score: 71 },
    { id: 8, logo: "🟡", name: "Kotak Mahindra", type: "Personal", rate: 10.99, max: 3500000, speed: "24 hrs", minCibil: 700, minSalary: 25000, tenureYrs: 6, processingFee: 2.0, score: 90 },
    { id: 9, logo: "🏢", name: "PNB Housing", type: "Home", rate: 8.75, max: 40000000, speed: "6 days", minCibil: 650, minSalary: 30000, tenureYrs: 30, processingFee: 0.5, score: 88 },
    { id: 10, logo: "🚗", name: "Tata Capital", type: "Car", rate: 9.5, max: 1500000, speed: "36 hrs", minCibil: 680, minSalary: 18000, tenureYrs: 7, processingFee: 1.25, score: 85 },
    { id: 11, logo: "🎓", name: "Avanse Financial", type: "Education", rate: 10.9, max: 5000000, speed: "4 days", minCibil: 0, minSalary: 0, tenureYrs: 15, processingFee: 1.0, score: 87, coApplicantReq: true },
    { id: 12, logo: "📘", name: "HDFC Credila", type: "Education", rate: 9.9, max: 6000000, speed: "3 days", minCibil: 0, minSalary: 0, tenureYrs: 15, processingFee: 1.0, score: 92, coApplicantReq: true },
    { id: 13, logo: "💼", name: "IDFC First Bank", type: "Business", rate: 12.5, max: 7500000, speed: "3 days", minCibil: 700, minSalary: 50000, tenureYrs: 5, processingFee: 2.0, score: 84 },
    { id: 14, logo: "🟣", name: "Yes Bank", type: "Personal", rate: 11.25, max: 3000000, speed: "48 hrs", minCibil: 690, minSalary: 25000, tenureYrs: 5, processingFee: 2.25, score: 82 },
    { id: 15, logo: "🏗", name: "Bajaj Housing", type: "Home", rate: 8.5, max: 45000000, speed: "5 days", minCibil: 650, minSalary: 30000, tenureYrs: 30, processingFee: 0.4, score: 92 },
  ];

  // ---- Eligibility logic ----
  // Uses cibil + salary (required) and, if present on `user`, existingEMI
  // to approximate debt-to-income. Falls back safely if those fields are absent,
  // so this won't break wherever `user` is built elsewhere in the app.
  const getElig = (l) => {
    if (user.cibil < l.minCibil) return { pct: 15, label: "Not Eligible", color: T.danger };
    if (user.salary < l.minSalary) return { pct: 35, label: "Low Income", color: T.danger };

    const existingEMI = user.existingEMI || 0;
    const dti = user.salary > 0 ? existingEMI / user.salary : 0; // debt-to-income ratio
    if (dti > 0.6) return { pct: 20, label: "High Debt Load", color: T.danger };

    const cf = Math.min(100, ((user.cibil - l.minCibil) / (900 - l.minCibil)) * 100);
    const sf = Math.min(100, ((user.salary - l.minSalary) / (200000 - l.minSalary)) * 100);
    const dtiPenalty = dti * 100; // higher existing debt drags the score down
    const pct = Math.round(Math.max(0, cf * 0.5 + sf * 0.35 - dtiPenalty * 0.15));

    return {
      pct,
      label: pct > 80 ? "High Eligible" : pct > 55 ? "Eligible" : "Low Eligible",
      color: pct > 80 ? T.primary : pct > 55 ? T.gold : T.danger,
    };
  };

  const filtered = useMemo(() => {
    const list = filter === "All" ? lenders : lenders.filter((l) => l.type === filter);
    const withElig = list.map((l) => ({ ...l, _elig: getElig(l) }));
    const sorted = [...withElig].sort((a, b) => {
      if (sortBy === "Rate") return a.rate - b.rate;
      if (sortBy === "Speed") return a.speed.localeCompare(b.speed);
      if (sortBy === "Eligibility") return b._elig.pct - a._elig.pct;
      return b.score - a.score; // default: Score
    });
    return sorted;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, sortBy, user.cibil, user.salary, user.existingEMI]);

  const selected = sel || filtered[0];
  const elig = getElig(selected);
  const rateData = lenders.map((l) => ({ name: l.name.split(" ")[0], rate: l.rate }));
  const types = ["All", "Personal", "Home", "Car", "Education", "Business"];

  return (
    <div className="anim-in">
      <div className="page-header">
        <div>
          <h2 style={{ fontSize: 28, fontWeight: 800 }}>Market Hub</h2>
          <p style={{ color: T.textSub, fontSize: 13, marginTop: 4 }}>Compare lenders · Check eligibility · Find best rates</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {types.map((t) => (
            <button key={t} className={`chip ${filter === t ? "on" : ""}`} onClick={() => { setFilter(t); setSel(null); }}>
              {t}
            </button>
          ))}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            style={{ background: T.border, color: T.text, border: "none", borderRadius: 8, fontSize: 12, padding: "6px 10px" }}
          >
            <option value="Score">Sort: Lender Score</option>
            <option value="Rate">Sort: Rate (low→high)</option>
            <option value="Eligibility">Sort: Your Eligibility</option>
            <option value="Speed">Sort: Speed</option>
          </select>
        </div>
      </div>

      <div className="mkt-grid">
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {filtered.map((l) => {
            const e = l._elig;
            return (
              <div
                key={l.id}
                onClick={() => setSel(l)}
                className="panel"
                style={{ padding: 18, cursor: "pointer", display: "flex", alignItems: "center", gap: 16, borderLeft: selected?.id === l.id ? `3px solid ${T.primary}` : "1px solid transparent" }}
              >
                <div style={{ fontSize: 26, width: 38, textAlign: "center" }}>{l.logo}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{l.name}</div>
                    <span className="tag hide-mobile" style={{ background: T.border, color: T.textSub, fontSize: 10 }}>{l.type}</span>
                  </div>
                  <div style={{ display: "flex", gap: 12, marginTop: 6 }}>
                    <span className="mono" style={{ fontSize: 16, fontWeight: 800, color: l.rate < 10 ? T.primary : l.rate < 13 ? T.gold : T.danger }}>{l.rate}%</span>
                    <span style={{ fontSize: 12, color: T.textSub, alignSelf: "center" }}>p.a. · {l.speed}</span>
                    {l.coApplicantReq && <span style={{ fontSize: 11, color: T.textMuted, alignSelf: "center" }}>· co-applicant req.</span>}
                  </div>
                </div>
                <div style={{ textAlign: "right", minWidth: 90 }}>
                  <div style={{ fontSize: 11, color: e.color, fontWeight: 600 }}>{e.label}</div>
                  <div style={{ marginTop: 6, height: 4, borderRadius: 4, background: T.border }}>
                    <div style={{ width: `${e.pct}%`, height: "100%", borderRadius: 4, background: e.color, transition: "width 0.4s" }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="panel" style={{ padding: 28 }}>
          <div style={{ textAlign: "center", marginBottom: 22 }}>
            <div style={{ fontSize: 38, marginBottom: 8 }}>{selected.logo}</div>
            <h3 style={{ fontWeight: 800, fontSize: 19 }}>{selected.name}</h3>
            <span className="tag" style={{ background: T.blueDim, color: T.blue, marginTop: 8, display: "inline-block" }}>{selected.type} Loan</span>
          </div>
          <div className="panel-flat" style={{ padding: 18, marginBottom: 16 }}>
            {[
              { l: "Interest Rate", v: `${selected.rate}% p.a.`, c: T.primary },
              { l: "Max Loan Amount", v: fmtK(selected.max), c: T.text },
              { l: "Max Tenure", v: `${selected.tenureYrs} yrs`, c: T.text },
              { l: "Processing Fee", v: `${selected.processingFee}%`, c: T.text },
              { l: "Processing Speed", v: selected.speed, c: T.blue },
              { l: "Min. CIBIL Required", v: selected.minCibil ? String(selected.minCibil) : "N/A", c: T.text },
              { l: "Min. Monthly Salary", v: selected.minSalary ? fmt(selected.minSalary) : "N/A", c: T.text },
              { l: "Lender Score", v: `${selected.score}/100`, c: T.gold },
            ].map((r, i, arr) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: i < arr.length - 1 ? `1px solid ${T.border}` : "none" }}>
                <span style={{ fontSize: 12, color: T.textSub }}>{r.l}</span>
                <span className="mono" style={{ fontWeight: 700, color: r.c, fontSize: 12 }}>{r.v}</span>
              </div>
            ))}
          </div>
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontSize: 13, color: T.textSub }}>Your Eligibility</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: elig.color }}>{elig.pct}%</span>
            </div>
            <div style={{ height: 7, borderRadius: 7, background: T.border }}>
              <div style={{ width: `${elig.pct}%`, height: "100%", borderRadius: 7, background: elig.color, transition: "width 0.6s", boxShadow: `0 0 8px ${elig.color}66` }} />
            </div>
          </div>
          <button className="btn-p" style={{ width: "100%", fontSize: 14 }}>Apply for Pre-Approval →</button>
        </div>
      </div>

      <div className="panel" style={{ padding: 24 }}>
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 16 }}>Interest Rate Comparison (All Lenders)</div>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={rateData} barSize={22}>
            <CartesianGrid stroke={T.border} strokeDasharray="4 4" vertical={false} />
            <XAxis dataKey="name" tick={{ fill: T.textMuted, fontSize: 10 }} axisLine={false} tickLine={false} interval={0} angle={-30} textAnchor="end" height={50} />
            <YAxis domain={[6, 20]} tickFormatter={(v) => `${v}%`} tick={{ fill: T.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip formatter={(v) => [`${v}%`, "Rate"]} contentStyle={{ background: "rgba(3,7,15,0.95)", border: `1px solid ${T.border}`, borderRadius: 8, fontSize: 12 }} />
            <Bar dataKey="rate" radius={[6, 6, 0, 0]}>
              {rateData.map((e, i) => <Cell key={i} fill={e.rate < 10 ? T.primary : e.rate < 13 ? T.gold : T.danger} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}