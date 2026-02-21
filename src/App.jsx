import './App.css';
import React, { useState, useEffect, useCallback } from 'react';

// --- Constants & Utilities ---
const FEED = "https://www.nbkr.kg/XML/daily.xml";
const PROXIES = [
  (u) => u,
  (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
  (u) => `https://corsproxy.io/?${encodeURIComponent(u)}`
];

const CURRENCIES = [
  ["USD", "US Dollar"], ["EUR", "Euro"], ["RUB", "Russian Ruble"], ["KGS", "Kyrgyz Som"],
  ["KZT", "Kazakhstani Tenge"], ["UZS", "Uzbek Som"], ["GBP", "British Pound"], ["CNY", "Chinese Yuan"],
  ["JPY", "Japanese Yen"], ["KRW", "Korean Won"], ["TRY", "Turkish Lira"], ["AED", "UAE Dirham"],
  ["INR", "Indian Rupee"], ["CHF", "Swiss Franc"], ["CAD", "Canadian Dollar"], ["AUD", "Australian Dollar"]
];

const fmt = (n) => new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 6 }).format(n);

function App() {
  // --- State ---
  const [rates, setRates] = useState({ KGS: 1 });
  const [amount, setAmount] = useState(localStorage.getItem("fx_amount") || "100");
  const [from, setFrom] = useState(localStorage.getItem("fx_from") || "USD");
  const [to, setTo] = useState(localStorage.getItem("fx_to") || "KGS");
  const [result, setResult] = useState("");
  const [rateInfo, setRateInfo] = useState("Rate: —");
  const [updateDate, setUpdateDate] = useState("—");
  const [msg, setMsg] = useState("Loading NBKR rates...");

  // --- Logic: Fetching ---
  const fetchRates = async () => {
    let lastErr = null;
    for (const toURL of PROXIES) {
      try {
        const r = await fetch(toURL(FEED), { cache: "no-store" });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const buf = await r.arrayBuffer();

        let text = new TextDecoder("windows-1251").decode(buf);
        if (!text.includes("<CurrencyRates")) text = new TextDecoder("utf-8").decode(buf);
        if (!text.includes("<CurrencyRates")) throw new Error("Bad XML");

        const doc = new DOMParser().parseFromString(text, "text/xml");
        const root = doc.querySelector("CurrencyRates");
        const dateAttr = root?.getAttribute("Date") || "";
        const newRates = { KGS: 1 };

        doc.querySelectorAll("Currency").forEach(c => {
          const code = c.getAttribute("ISOCode");
          const nominal = parseFloat(c.querySelector("Nominal")?.textContent || "1");
          const value = parseFloat((c.querySelector("Value")?.textContent || "0").replace(",", "."));
          if (code && value) newRates[code] = value / nominal;
        });

        setRates(newRates);
        setUpdateDate(dateAttr);
        setMsg("Done ✅");
        return newRates;
      } catch (e) {
        lastErr = e;
      }
    }
    setMsg(`Error: ${lastErr?.message}`);
    return null;
  };

  // --- Logic: Calculation ---
  const convert = useCallback((currentAmount, currentFrom, currentTo, currentRates) => {
    const numAmount = Number(String(currentAmount).replace(",", "."));
    
    // Persistence
    localStorage.setItem("fx_amount", currentAmount);
    localStorage.setItem("fx_from", currentFrom);
    localStorage.setItem("fx_to", currentTo);

    if (!isFinite(numAmount) || numAmount <= 0) {
      setMsg("Enter amount > 0");
      setResult("");
      return;
    }

    if (!currentRates[currentFrom] || !currentRates[currentTo]) {
      setMsg("Currency not in feed");
      return;
    }

    const rate = currentRates[currentFrom] / currentRates[currentTo];
    setResult(fmt(numAmount * rate));
    setRateInfo(`1 ${currentFrom} = ${fmt(rate)} ${currentTo}`);
    setMsg("Done ✅");
  }, []);

  // --- Effects ---
  useEffect(() => {
    fetchRates().then(initialRates => {
      if (initialRates) {
        convert(amount, from, to, initialRates);
      }
    });
  }, []);

  // Auto-calculate on input change (with simple debounce logic could be added, but here it is direct)
  useEffect(() => {
    if (Object.keys(rates).length > 1) {
      const timer = setTimeout(() => convert(amount, from, to, rates), 250);
      return () => clearTimeout(timer);
    }
  }, [amount, from, to, rates, convert]);

  const handleSwap = () => {
    const oldFrom = from;
    setFrom(to);
    setTo(oldFrom);
  };

  return (
    <main className="wrap">
      <header className="head">
        <h1>Currency Converter</h1>
        <p className="sub">Source: NBKR (daily.xml)</p>
      </header>

      <section className="card">
        <div className="row">
          <div className="col">
            <label className="lbl">Amount</label>
            <input 
              className="in" 
              value={amount} 
              onChange={(e) => setAmount(e.target.value)} 
            />
            <select className="sel" value={from} onChange={(e) => setFrom(e.target.value)}>
              {CURRENCIES.map(([code, name]) => (
                rates[code] && <option key={code} value={code}>{code} — {name}</option>
              ))}
            </select>
          </div>

          <button className="swap" onClick={handleSwap}>⇄</button>

          <div className="col">
            <label className="lbl">Result</label>
            <input className="in" value={result} readOnly />
            <select className="sel" value={to} onChange={(e) => setTo(e.target.value)}>
              {CURRENCIES.map(([code, name]) => (
                rates[code] && <option key={code} value={code}>{code} — {name}</option>
              ))}
            </select>
          </div>
        </div>

        <button className="btn" onClick={() => convert(amount, from, to, rates)}>
          Convert
        </button>

        <div className="meta">
          <span>Rate: {rateInfo}</span>
          <span>Updated: {updateDate} (NBKR)</span>
        </div>

        <p className="msg">{msg}</p>
      </section>

      <footer className="foot">Tip: Vite + React • NBKR rates</footer>
    </main>
  );
}

export default App;