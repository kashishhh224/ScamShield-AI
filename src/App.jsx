import { useState, useRef, useCallback } from 'react';
import './App.css';

// ─── API ─────────────────────────────────────────────────────────────────────
const API_URL = 'http://localhost:5000/analyze';

/**
 * Normalise the server response into the shape ResultCard expects.
 * Handles both a rich object response and a plain { label, confidence } style.
 */
function normaliseResult(data) {
  // ── New API shape: { verdict, confidence, risk_score, risk_level, scam_category, reasons, suspicious_phrases, safety_advice }
  if (data.verdict === 'Scam' || data.verdict === 'Safe') {
    const isScam = data.verdict === 'Scam';
    const score  = data.risk_score ?? data.confidence ?? (isScam ? 75 : 15);
    const rawRiskLevel = data.risk_level || (score >= 71 ? 'high' : score >= 41 ? 'medium' : 'low');
    const riskLevel = rawRiskLevel.toLowerCase();

    // Map danger/warning/safe to high/medium/low
    let type;
    let icon;
    let verdictText;

    if (riskLevel === 'high') {
      type = 'danger';
      icon = '🚨';
      verdictText = 'High-Risk Scam Detected';
    } else if (riskLevel === 'medium') {
      type = 'warning';
      icon = '⚠️';
      verdictText = 'Suspicious – Proceed with Caution';
    } else {
      type = 'safe';
      icon = '✅';
      verdictText = 'Appears Legitimate';
    }

    return {
      verdict:            isScam ? verdictText : 'Appears Legitimate',
      type,
      icon,
      score,
      riskLevel,
      category:           data.scam_category && data.scam_category !== 'none' ? data.scam_category : null,
      explanation:        data.explanation || null,
      summary:            `AI is ${data.confidence ?? score}% confident this message is ${data.verdict.toLowerCase()}.`,
      flags:              data.reasons?.length ? data.reasons : ['No reasons provided'],
      suspicious_phrases: data.suspicious_phrases ?? [],
      psychological_tricks: data.psychological_tricks ?? [],
      recommendation:     data.safety_advice ?? 'Stay vigilant and verify any unexpected requests.',
      prevention_tips:    data.prevention_tips ?? []
    };
  }

  // ── Legacy / fallback shape
  if (data.type && data.verdict) {
    return {
      ...data,
      riskLevel: data.riskLevel || (data.type === 'danger' ? 'high' : data.type === 'warning' ? 'medium' : 'low'),
      category: data.category || (data.type === 'danger' ? 'scam' : null),
      psychological_tricks: data.psychological_tricks || []
    };
  }

  const score  = data.risk_score ?? Math.round((data.confidence ?? data.score ?? 0.5) * 100);
  const isScam = (data.label ?? data.result ?? '').toLowerCase().includes('scam');
  const isSusp = (data.label ?? data.result ?? '').toLowerCase().includes('suspect');

  if (isScam || score >= 70) {
    return {
      verdict: data.verdict ?? 'High-Risk Scam Detected',
      type: 'danger', icon: '🚨', score,
      riskLevel: 'high',
      category: data.category ?? 'scam',
      psychological_tricks: data.psychological_tricks ?? ['urgency'],
      summary: data.summary ?? 'This message contains indicators associated with phishing or fraud.',
      flags: data.flags ?? data.reasons ?? ['Classified as scam by AI model'],
      suspicious_phrases: [],
      recommendation: data.recommendation ?? 'Do NOT click any links or provide personal information.',
      prevention_tips: []
    };
  } else if (isSusp || score >= 40) {
    return {
      verdict: data.verdict ?? 'Suspicious – Proceed with Caution',
      type: 'warning', icon: '⚠️', score,
      riskLevel: 'medium',
      category: data.category ?? 'suspicious',
      psychological_tricks: data.psychological_tricks ?? ['urgency'],
      summary: data.summary ?? 'Some characteristics of this message warrant caution.',
      flags: data.flags ?? data.reasons ?? ['Possible suspicious content detected'],
      suspicious_phrases: [],
      recommendation: data.recommendation ?? 'Verify the sender through official channels.',
      prevention_tips: []
    };
  } else {
    return {
      verdict: data.verdict ?? 'Appears Legitimate',
      type: 'safe', icon: '✅', score: Math.max(score, 8),
      riskLevel: 'low',
      category: null, explanation: null,
      psychological_tricks: [],
      summary: data.summary ?? 'No significant scam indicators were found.',
      flags: data.flags ?? data.reasons ?? ['No suspicious patterns detected'],
      suspicious_phrases: [],
      recommendation: data.recommendation ?? 'Always stay vigilant.',
      prevention_tips: []
    };
  }
}

// ─── Example messages ───────────────────────────────────────────────────────
const EXAMPLE_MESSAGES = [
  {
    label: '💸 UPI Scam',
    text: "Congratulations! You have received a cashback of ₹5,000 on Google Pay. Click here and enter your UPI PIN to claim the money directly into your bank account.",
  },
  {
    label: '💼 Job Scam',
    text: "You have been selected for a remote part-time job! Earn $500/day working 1 hour. No experience needed. Pay a small registration fee of $50 to start your training. Contact us on Telegram @HR_Recruit99.",
  },
  {
    label: '🆔 KYC Scam',
    text: "Dear Customer, your bank account KYC is suspended. Update your PAN card immediately via this link: http://kyc-update-verify.net/ to prevent account blocking within 24 hours.",
  },
  {
    label: '📦 Delivery Scam',
    text: "Post Office: Your package #894372 cannot be delivered due to incomplete address. Please pay the redelivery fee of $1.99 and update your details here: http://post-redelivery-fee.com",
  },
  {
    label: '🎁 Lottery Scam',
    text: "Congratulations! Your mobile number has won a cash prize of $500,000 in our Annual Lucky Draw Promo. To claim your prize money, please contact our claims department at lucky-claims@lotterypromos.com with your Winning Ticket No: LT-8849.",
  },
];


const MAX_CHARS = 2000;

// ─── Icons (inline SVG) ───────────────────────────────────────────────────────
const ShieldIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
  </svg>
);

const ScanIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 7V5a2 2 0 012-2h2M17 3h2a2 2 0 012 2v2M21 17v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2"/>
    <rect x="7" y="7" width="10" height="10" rx="1"/>
  </svg>
);

const MessageIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
  </svg>
);

// ─── Highlighted Text View ─────────────────────────────────────────────────────
function HighlightedText({ text, phrases, type }) {
  if (!phrases || phrases.length === 0) {
    return <div className="highlighted-message-view">{text}</div>;
  }

  // Escape regex specials and sort by length descending to match longest phrases first
  const escapeRegExp = (string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const sortedPhrases = [...phrases].sort((a, b) => b.length - a.length);
  const pattern = sortedPhrases.map(escapeRegExp).join('|');
  const regex = new RegExp(`(${pattern})`, 'gi');
  
  const parts = text.split(regex);

  return (
    <div className="highlighted-message-view">
      {parts.map((part, i) => {
        const isMatch = phrases.some(p => p.toLowerCase() === part.toLowerCase());
        if (isMatch) {
          return <mark key={i} className={`inline-highlight ${type}`}>{part}</mark>;
        }
        return <span key={i}>{part}</span>;
      })}
    </div>
  );
}

// ─── Result Card ─────────────────────────────────────────────────────────────
function ResultCard({ result }) {
  const isScam     = result.type !== 'safe';
  const hasPhrases = result.suspicious_phrases?.length > 0;
  const hasTips    = result.prevention_tips?.length > 0;
  const riskLabel  = result.riskLevel || (result.type === 'danger' ? 'high' : result.type === 'warning' ? 'medium' : 'low');
  const hasTricks  = result.psychological_tricks?.length > 0;

  return (
    <div className="result-section" id="result-output">
      <div className={`rc-wrap ${result.type}`}>

        {/* ── Top banner: verdict label ── */}
        <div className="rc-banner">
          <div className={`verdict-badge ${result.type}`}>
            <span className="verdict-icon">{result.icon}</span>
            <span className="verdict-label">
              {isScam ? (result.type === 'danger' ? 'SCAM' : 'SUSPICIOUS') : 'SAFE'}
            </span>
          </div>
          <div className="rc-summary-col">
            <p className="rc-summary">
              {result.explanation || result.summary}
            </p>
          </div>
        </div>

        {/* ── Metrics Grid ── */}
        <div className="rc-metrics-grid">
          <div className="rc-metric-card">
            <span className="rc-metric-label">Scam Category</span>
            <span className="rc-metric-value category-value">
              {result.category ? result.category : 'None (Safe)'}
            </span>
          </div>
          <div className="rc-metric-card">
            <span className="rc-metric-label">Risk Level</span>
            <span className={`rc-metric-value risk-level-value ${riskLabel.toLowerCase()}`}>
              {riskLabel.toUpperCase()}
            </span>
          </div>
          <div className="rc-metric-card">
            <span className="rc-metric-label">Risk Score</span>
            <span className={`rc-metric-value risk-score-value ${result.type}`}>
              {result.score}/100
            </span>
          </div>
        </div>

        {/* ── Psychological tricks ── */}
        {isScam && hasTricks && (
          <div className="rc-block">
            <div className="rc-block-title">🧠 Manipulation Tactics Detected</div>
            <div className="tricks-grid">
              {result.psychological_tricks.map((trick, i) => {
                let emoji = '🔮';
                const lowerTrick = trick.toLowerCase();
                if (lowerTrick.includes('urgency') || lowerTrick.includes('rush') || lowerTrick.includes('time')) emoji = '⏳';
                else if (lowerTrick.includes('reward') || lowerTrick.includes('win') || lowerTrick.includes('money') || lowerTrick.includes('cash') || lowerTrick.includes('claim')) emoji = '🎁';
                else if (lowerTrick.includes('fear') || lowerTrick.includes('threat') || lowerTrick.includes('warn') || lowerTrick.includes('suspend') || lowerTrick.includes('block') || lowerTrick.includes('prevent')) emoji = '😨';
                else if (lowerTrick.includes('authority') || lowerTrick.includes('trust') || lowerTrick.includes('bank') || lowerTrick.includes('official') || lowerTrick.includes('post office')) emoji = '🛡️';
                else if (lowerTrick.includes('scarcity')) emoji = '💎';
                
                return (
                  <span className={`trick-chip ${lowerTrick}`} key={i}>
                    <span className="trick-emoji">{emoji}</span>
                    <span className="trick-name">{trick}</span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Progress bar ── */}
        <div className="rc-block">
          <div className="rc-block-header">
            <span className="rc-block-title">📊 How risky is this?</span>
            <span className={`rc-confidence-pct ${result.type}`}>{result.score}%</span>
          </div>
          <div className="confidence-track">
            <div
              className={`confidence-fill ${result.type}`}
              style={{ width: `${result.score}%` }}
            />
          </div>
          <div className="confidence-labels">
            <span>0% (Low)</span>
            <span className={`risk-badge-inline ${result.type}`}>{riskLabel} Risk</span>
            <span>100% (High)</span>
          </div>
        </div>

        {/* ── Reasons ── */}
        <div className="rc-block">
          <div className="rc-block-title">
            {isScam ? '🔍 What caught our attention' : '✅ Why this looks okay'}
          </div>
          <ol className="reasons-list">
            {result.flags.map((reason, i) => (
              <li className="reason-item" key={i}>
                <span className={`reason-num ${result.type}`}>{i + 1}</span>
                <span className="reason-text">{reason}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* ── Suspicious phrases ── */}
        {hasPhrases && (
          <div className="rc-block">
            <div className="rc-block-title">🚩 Suspicious Phrases Detected</div>
            <div className="phrases-grid">
              {result.suspicious_phrases.map((phrase, i) => (
                <span className={`phrase-highlight ${result.type}`} key={i}>
                  <span className="phrase-quote">"</span>{phrase}<span className="phrase-quote">"</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ── Prevention Tips Card ── */}
        <div className="rc-block prevention-tips-card">
          <div className="rc-block-title">💡 Stay safe — quick tips</div>
          <ul className="prevention-tips-bullets">
            <li>
              <span className="bullet-dot">•</span>
              <span className="tip-content"><strong>Do not share OTP:</strong> Never share One-Time Passwords or login credentials.</span>
            </li>
            <li>
              <span className="bullet-dot">•</span>
              <span className="tip-content"><strong>Do not click unknown links:</strong> Avoid clicking links from suspicious or unverified senders.</span>
            </li>
            <li>
              <span className="bullet-dot">•</span>
              <span className="tip-content"><strong>Verify sender identity:</strong> Always double-check who the sender is through official apps or websites.</span>
            </li>
          </ul>
        </div>

        {/* ── Safety advice footer ── */}
        <div className={`advice-footer ${result.type}`}>
          <span className="advice-icon">💡</span>
          <div className="advice-body">
            <div className="advice-label">What we recommend</div>
            <div className="advice-text">{result.recommendation}</div>
            {hasTips && (
              <ul className="prevention-tips-list">
                {result.prevention_tips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [message, setMessage] = useState('');
  const [result,  setResult]  = useState(null);
  const [error,   setError]   = useState(null);
  const [loading, setLoading] = useState(false);
  const textareaRef           = useRef(null);
  const abortRef              = useRef(null);

  const handleAnalyze = useCallback(async () => {
    if (!message.trim() || loading) return;

    // Cancel any in-flight request
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setResult(null);
    setError(null);

    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Server error ${res.status}${text ? `: ${text}` : ''}`);
      }

      const data = await res.json();
      setResult(normaliseResult(data));
    } catch (err) {
      if (err.name === 'AbortError') return; // user cancelled — stay quiet
      setError(err.message || 'An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [message, loading]);

  const handleClear = () => {
    abortRef.current?.abort();
    setMessage('');
    setResult(null);
    setError(null);
    setLoading(false);
    textareaRef.current?.focus();
  };

  const handleExample = (text) => {
    setMessage(text);
    setResult(null);
    setError(null);
  };

  const handleKey = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') handleAnalyze();
  };

  const charWarn = message.length > MAX_CHARS * 0.85;

  return (
    <div className="app">
      {/* Background blobs */}
      <div className="bg-blob bg-blob-1" />
      <div className="bg-blob bg-blob-2" />
      <div className="bg-blob bg-blob-3" />

      {/* Navbar */}
      <nav className="navbar">
        <div className="navbar-brand">
          <div className="brand-icon">🛡️</div>
          <div className="brand-info">
            <span className="brand-text">ScamShield AI</span>
            <span className="brand-tagline">You're protected with AI</span>
          </div>
        </div>
        <div className="navbar-badge">
          <span className="badge-dot" />
          AI Guard Active
        </div>
      </nav>

      {/* Main content */}
      <main className="main">
        {/* Hero */}
        <div className="hero">
          <div className="hero-tag">
            <ShieldIcon />
            Free &amp; instant scam check
          </div>
          <h1 className="hero-title">
            Let's check if this<br />
            <span className="gradient-text">message is safe</span>
          </h1>
          <p className="hero-subtitle">
            Paste any suspicious text, email, or DM — we'll tell you if it's a scam in seconds.
          </p>
        </div>

        {/* Detector card */}
        <div className="detector-card">
          <div className="detector-card-header">
            <h2 className="detector-card-title">
              ✉️ Message Scanner
            </h2>
            <p className="detector-card-desc">
              Drop in the message you're unsure about. Our AI will look for red flags and give you clear, easy-to-understand advice.
            </p>
          </div>

          {/* Textarea */}
          <div className="input-header">
            <label className="input-label" htmlFor="message-input">
              <MessageIcon />
              Your message
            </label>
            <span className={`char-count ${charWarn ? 'warn' : ''}`}>
              {message.length} / {MAX_CHARS}
            </span>
          </div>

          <div className="textarea-wrapper">
            {result ? (
              <HighlightedText text={message} phrases={result.suspicious_phrases} type={result.type} />
            ) : (
              <textarea
                id="message-input"
                ref={textareaRef}
                className="message-textarea"
                value={message}
                onChange={e => {
                  if (e.target.value.length <= MAX_CHARS) setMessage(e.target.value);
                }}
                onKeyDown={handleKey}
                placeholder="Paste the message here — a text, email, WhatsApp forward, or social media DM you're not sure about…"
                spellCheck="false"
                aria-label="Message to analyse"
              />
            )}
          </div>

          {/* Quick examples */}
          <div className="examples">
            <span className="examples-label">Not sure? Try a sample:</span>
            {EXAMPLE_MESSAGES.map((ex, i) => (
              <button
                key={i}
                className="example-chip"
                onClick={() => handleExample(ex.text)}
                type="button"
                id={`example-${i}`}
              >
                {ex.label}
              </button>
            ))}
          </div>

          {/* Action buttons */}
          <div className="btn-row">
            {!result ? (
              <button
                id="analyze-btn"
                className="btn-analyze"
                onClick={handleAnalyze}
                disabled={!message.trim() || loading}
                type="button"
                aria-busy={loading}
              >
                {loading ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    Checking now…
                  </>
                ) : (
                  <>
                    <ScanIcon />
                    Check if it's safe
                  </>
                )}
              </button>
            ) : (
              <button
                className="btn-analyze edit-mode"
                onClick={() => setResult(null)}
                type="button"
              >
                ✎ Edit Message
              </button>
            )}

            {(message || result) && (
              <button
                id="clear-btn"
                className="btn-clear"
                onClick={handleClear}
                type="button"
              >
                Clear
              </button>
            )}
          </div>

          {/* Error */}
          {error && (
            <div className="result-section">
              <div className="error-card">
                <div className="error-icon">😕</div>
                <div className="error-body">
                  <div className="error-title">Something went wrong</div>
                  <div className="error-message">{error}</div>
                  <div className="error-hint">
                    Make sure the server is running at
                    <code className="error-code">http://localhost:5000/analyze</code>.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Loading animation while analyzing */}
          {loading && (
            <div className="loading-card">
              <div className="loading-shield">🛡️</div>
              <p className="loading-title">Analyzing your message…</p>
              <p className="loading-subtitle">Our AI is scanning for scam patterns, urgency tricks, and suspicious links</p>
              <div className="loading-dots" aria-hidden="true">
                <span className="loading-dot" />
                <span className="loading-dot" />
                <span className="loading-dot" />
              </div>
              <div className="skeleton-loader-card">
                <div className="skeleton-header">
                  <div className="skeleton-pulse skeleton-badge" />
                  <div className="skeleton-pulse skeleton-text-line-short" />
                </div>
                <div className="skeleton-body">
                  <div className="skeleton-pulse skeleton-progress-bar" />
                  <div className="skeleton-pulse skeleton-text-line" />
                  <div className="skeleton-pulse skeleton-text-line" />
                </div>
              </div>
            </div>
          )}

          {/* Result */}
          {result && <ResultCard result={result} />}
        </div>

        {/* Stats row */}
        <div className="stats-row">
          {[
            { value: '99.2%', label: 'Accuracy rate' },
            { value: '<2s',   label: 'Results in seconds' },
            { value: '50M+',  label: 'Messages checked' },
            { value: '24/7',  label: 'Always watching' },
          ].map((s, i) => (
            <div className="stat-card" key={i}>
              <div className="stat-value">{s.value}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          ))}
        </div>

        {/* Common Scams in India Section */}
        <section className="scams-section">
          <h2 className="section-title">Scams to watch out for 🇮🇳</h2>
          <p className="section-subtitle">
            A little awareness goes a long way. Here are the most common tricks scammers use — stay one step ahead.
          </p>
          <div className="scams-grid">
            {[
              {
                title: 'UPI Fraud',
                emoji: '💸',
                desc: 'Scammers send fake payment requests or QR codes, asking you to enter your UPI PIN to "receive" money.',
              },
              {
                title: 'KYC Scam',
                emoji: '🆔',
                desc: 'Fraudsters impersonate bank officials, threatening to block your account unless you share PAN/Aadhaar or OTPs.',
              },
              {
                title: 'Fake Job Offers',
                emoji: '💼',
                desc: 'Offers for high-paying remote work that demand advance payments for registration, training, or fees.',
              },
              {
                title: 'Delivery Scam',
                emoji: '📦',
                desc: 'Messages claiming a package is held due to address issues, urging you to pay a tiny fee to reschedule.',
              },
              {
                title: 'Lottery Scam',
                emoji: '🎁',
                desc: 'Alerts claiming you won a lucky draw, demanding custom fees or taxes upfront to release the cash prize.',
              },
            ].map((scam, i) => (
              <div className="scam-info-card" key={i}>
                <div className="scam-card-header">
                  <span className="scam-card-emoji">{scam.emoji}</span>
                  <h3 className="scam-card-title">{scam.title}</h3>
                </div>
                <p className="scam-card-desc">{scam.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="app-footer">
        <div className="footer-shield">
          🛡️ You're protected with AI
        </div>
        <p className="footer-text">
          ScamShield AI — helping you stay safe online, one message at a time.
        </p>
      </footer>
    </div>
  );
}
