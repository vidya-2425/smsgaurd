import React, { useMemo, useState } from "react";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "single", label: "Single Message" },
  { id: "bulk", label: "Bulk CSV Upload" },
];

const LABEL_COLORS = {
  FRAUD: "#dc2626",
  SUSPICIOUS: "#d97706",
  SAFE: "#16a34a",
};

function RiskBadge({ label }) {
  const color = LABEL_COLORS[label] || "#6b7280";
  const bg = color + "22";
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "0.15rem 0.5rem",
        borderRadius: "999px",
        fontSize: "0.75rem",
        fontWeight: 600,
        color,
        backgroundColor: bg,
        border: `1px solid ${color}44`,
        textTransform: "uppercase",
        letterSpacing: "0.04em",
      }}
    >
      {label || "UNKNOWN"}
    </span>
  );
}

function Gauge({ score }) {
  const clamped = Math.max(0, Math.min(100, score ?? 0));
  let color = "#16a34a";
  if (clamped >= 70) color = "#dc2626";
  else if (clamped >= 40) color = "#d97706";

  return (
    <div style={{ width: "100%", maxWidth: 320 }}>
      <div
        style={{
          position: "relative",
          height: 10,
          borderRadius: 999,
          background: "linear-gradient(to right, #16a34a, #eab308, #dc2626)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "#00000033",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            transformOrigin: "left center",
            transform: `scaleX(${clamped / 100 || 0.01})`,
            backgroundColor: color,
            boxShadow: `0 0 12px ${color}aa`,
            transition: "transform 0.3s ease",
          }}
        />
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 6,
          fontSize: "0.7rem",
          color: "#6b7280",
        }}
      >
        <span>Low</span>
        <span>Medium</span>
        <span>High</span>
      </div>
      <div
        style={{
          marginTop: 8,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: "0.8rem",
        }}
      >
        <span style={{ color: "#4b5563" }}>Fraud risk score</span>
        <span style={{ fontWeight: 700, color }}>{clamped}%</span>
      </div>
    </div>
  );
}

function HighlightedMessage({ message, flagged }) {
  if (!message) return null;
  if (!flagged || flagged.length === 0) {
    return <span>{message}</span>;
  }

  const segments = [];
  let lastIndex = 0;

  const escaped = flagged
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  const regex = new RegExp(escaped, "gi");
  let match;
  while ((match = regex.exec(message)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    if (start > lastIndex) {
      segments.push({
        text: message.slice(lastIndex, start),
        highlight: false,
        key: `${lastIndex}-${start}`,
      });
    }
    segments.push({
      text: message.slice(start, end),
      highlight: true,
      key: `${start}-${end}`,
    });
    lastIndex = end;
  }
  if (lastIndex < message.length) {
    segments.push({
      text: message.slice(lastIndex),
      highlight: false,
      key: `${lastIndex}-end`,
    });
  }

  return (
    <span>
      {segments.map((seg) =>
        seg.highlight ? (
          <mark
            key={seg.key}
            style={{
              backgroundColor: "#fef08a",
              padding: "0 1px",
              borderRadius: 2,
            }}
          >
            {seg.text}
          </mark>
        ) : (
          <span key={seg.key}>{seg.text}</span>
        )
      )}
    </span>
  );
}

function OverviewCard({ title, value, subtitle, color }) {
  return (
    <div
      style={{
        flex: 1,
        minWidth: 0,
        padding: "1rem",
        borderRadius: "0.75rem",
        background: "#020617",
        border: "1px solid #1f2937",
        boxShadow: "0 10px 40px #00000066",
      }}
    >
      <div
        style={{
          fontSize: "0.75rem",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          color: "#9ca3af",
          marginBottom: 6,
        }}
      >
        {title}
      </div>
      <div
        style={{
          fontSize: "1.6rem",
          fontWeight: 700,
          color: color || "#e5e7eb",
        }}
      >
        {value}
      </div>
      {subtitle && (
        <div
          style={{
            fontSize: "0.75rem",
            color: "#6b7280",
            marginTop: 4,
          }}
        >
          {subtitle}
        </div>
      )}
    </div>
  );
}

function App() {
  const [activeTab, setActiveTab] = useState("single");

  const [singleText, setSingleText] = useState("");
  const [singleLoading, setSingleLoading] = useState(false);
  const [singleError, setSingleError] = useState("");
  const [singleResult, setSingleResult] = useState(null);

  const [bulkFile, setBulkFile] = useState(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkError, setBulkError] = useState("");
  const [bulkData, setBulkData] = useState(null);
  const [bulkFilter, setBulkFilter] = useState("ALL");

  const [stats, setStats] = useState({
    singleCount: 0,
    singleFraud: 0,
    singleSuspicious: 0,
    singleSafe: 0,
  });

  const overallStats = useMemo(() => {
    const bulkTotals = {
      total: bulkData?.total || 0,
      fraud: bulkData?.fraud || 0,
      suspicious: bulkData?.suspicious || 0,
      safe: bulkData?.safe || 0,
    };

    return {
      totalAnalyzed: stats.singleCount + bulkTotals.total,
      fraud: stats.singleFraud + bulkTotals.fraud,
      suspicious: stats.singleSuspicious + bulkTotals.suspicious,
      safe: stats.singleSafe + bulkTotals.safe,
    };
  }, [stats, bulkData]);

  const connectionStatus = useMemo(() => {
    if (singleLoading || bulkLoading) return "Checking SMSGuard API…";
    if (singleResult || bulkData) return "Connected to SMSGuard API";
    return "Waiting for first request…";
  }, [singleLoading, bulkLoading, singleResult, bulkData]);

  const connectionColor = useMemo(() => {
    if (singleLoading || bulkLoading) return "#eab308";
    if (singleResult || bulkData) return "#22c55e";
    return "#6b7280";
  }, [singleLoading, bulkLoading, singleResult, bulkData]);

  async function handleAnalyzeSingle(e) {
    e.preventDefault();
    if (!singleText.trim()) {
      setSingleError("Please enter an SMS message.");
      return;
    }
    setSingleLoading(true);
    setSingleError("");
    try {
      const res = await fetch(`${API_BASE}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: singleText }),
      });
      if (!res.ok) {
        throw new Error(`API error: ${res.status}`);
      }
      const data = await res.json();
      setSingleResult(data);

      setStats((prev) => {
        const next = { ...prev, singleCount: prev.singleCount + 1 };
        if (data.label === "FRAUD") next.singleFraud += 1;
        else if (data.label === "SUSPICIOUS") next.singleSuspicious += 1;
        else if (data.label === "SAFE") next.singleSafe += 1;
        return next;
      });
    } catch (err) {
      console.error(err);
      setSingleError(
        "Failed to analyze message. Check that the FastAPI backend is running."
      );
    } finally {
      setSingleLoading(false);
    }
  }

  async function handleAnalyzeBulk(e) {
    e.preventDefault();
    if (!bulkFile) {
      setBulkError("Please select a CSV file first.");
      return;
    }
    setBulkLoading(true);
    setBulkError("");
    try {
      const form = new FormData();
      form.append("file", bulkFile);
      const res = await fetch(`${API_BASE}/analyze/bulk`, {
        method: "POST",
        body: form,
      });
      if (!res.ok) {
        throw new Error(`API error: ${res.status}`);
      }
      const data = await res.json();
      setBulkData(data);
    } catch (err) {
      console.error(err);
      setBulkError(
        "Failed to analyze CSV. Ensure backend is running and file is valid CSV."
      );
    } finally {
      setBulkLoading(false);
    }
  }

  function filteredBulkResults() {
    if (!bulkData?.results) return [];
    if (bulkFilter === "ALL") return bulkData.results;
    return bulkData.results.filter((r) => r.label === bulkFilter);
  }

  function exportBulkToCsv() {
    if (!bulkData?.results?.length) return;
    const header = ["id", "label", "score", "confidence", "flagged_terms", "message"];
    const rows = bulkData.results.map((r) => [
      r.id,
      r.label,
      r.score ?? "",
      r.confidence ?? "",
      (r.flagged_terms || []).join("|"),
      (r.message || "").replace(/\r?\n/g, " "),
    ]);
    const csv =
      header.join(",") +
      "\n" +
      rows
        .map((row) =>
          row
            .map((cell) => {
              const s = String(cell ?? "");
              if (/[",\n]/.test(s)) {
                return `"${s.replace(/"/g, '""')}"`;
              }
              return s;
            })
            .join(",")
        )
        .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "smsguard_bulk_results.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "radial-gradient(circle at top, #1f2937 0, #020617 45%, #000 100%)",
        color: "#e5e7eb",
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif',
        padding: "1.75rem 1.25rem 2.5rem",
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div style={{ width: "100%", maxWidth: 1100 }}>
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "1rem",
            marginBottom: "1.5rem",
            alignItems: "center",
          }}
        >
          <div>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                padding: "0.2rem 0.6rem",
                borderRadius: 999,
                background: "#0f172a",
                border: "1px solid #1f2937",
                fontSize: "0.65rem",
                textTransform: "uppercase",
                letterSpacing: "0.12em",
                color: "#9ca3af",
                marginBottom: 6,
              }}
            >
              SMSGuard
            </div>
            <h1
              style={{
                fontSize: "1.6rem",
                fontWeight: 700,
                letterSpacing: "-0.03em",
              }}
            >
              SMS Fraud Detection Console
            </h1>
            <p
              style={{
                marginTop: 4,
                fontSize: "0.85rem",
                color: "#9ca3af",
                maxWidth: 520,
              }}
            >
              Analyze individual SMS messages or entire campaigns for{" "}
              <span style={{ color: "#fbbf24" }}>fraud</span> and{" "}
              <span style={{ color: "#f97316" }}>suspicious patterns</span> using a
              TF‑IDF + Logistic Regression model.
            </p>
          </div>
          <div
            style={{
              padding: "0.75rem 0.9rem",
              borderRadius: "0.9rem",
              background: "#020617",
              border: "1px solid #1f2937",
              minWidth: 220,
              fontSize: "0.75rem",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                marginBottom: 4,
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "999px",
                  backgroundColor: connectionColor,
                  boxShadow: `0 0 12px ${connectionColor}aa`,
                }}
              />
              <span style={{ fontWeight: 600 }}>API Status</span>
            </div>
            <div style={{ color: "#9ca3af" }}>{connectionStatus}</div>
            <div style={{ marginTop: 4, color: "#6b7280" }}>
              Base URL: <span style={{ color: "#e5e7eb" }}>{API_BASE}</span>
            </div>
          </div>
        </header>

        <nav
          style={{
            display: "inline-flex",
            borderRadius: "999px",
            padding: 4,
            background: "#020617",
            border: "1px solid #1f2937",
            marginBottom: "1.5rem",
          }}
        >
          {TABS.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  border: "none",
                  outline: "none",
                  cursor: "pointer",
                  padding: "0.45rem 1.1rem",
                  borderRadius: "999px",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  color: active ? "#f9fafb" : "#9ca3af",
                  background: active
                    ? "linear-gradient(135deg, #22c55e, #16a34a)"
                    : "transparent",
                  boxShadow: active
                    ? "0 0 0 1px #22c55e55, 0 12px 30px #16a34a55"
                    : "none",
                  transition: "all 0.15s ease",
                  whiteSpace: "nowrap",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <main>
          {activeTab === "overview" && (
            <section>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
                  gap: "0.9rem",
                  marginBottom: "1.25rem",
                }}
              >
                <OverviewCard
                  title="Total Messages Analyzed"
                  value={overallStats.totalAnalyzed}
                  subtitle="Single + bulk scans this session"
                  color="#e5e7eb"
                />
                <OverviewCard
                  title="High-Risk (Fraud)"
                  value={overallStats.fraud}
                  subtitle="Flagged as outright fraud"
                  color={LABEL_COLORS.FRAUD}
                />
                <OverviewCard
                  title="Suspicious"
                  value={overallStats.suspicious}
                  subtitle="Needs manual review"
                  color={LABEL_COLORS.SUSPICIOUS}
                />
                <OverviewCard
                  title="Safe"
                  value={overallStats.safe}
                  subtitle="No obvious fraud patterns"
                  color={LABEL_COLORS.SAFE}
                />
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1fr)",
                  gap: "1.1rem",
                }}
              >
                <div
                  style={{
                    padding: "1rem",
                    borderRadius: "0.9rem",
                    background: "#020617",
                    border: "1px solid #1f2937",
                  }}
                >
                  <h2
                    style={{
                      fontSize: "0.95rem",
                      fontWeight: 600,
                      marginBottom: 4,
                    }}
                  >
                    Model at a glance
                  </h2>
                  <p
                    style={{
                      fontSize: "0.8rem",
                      color: "#9ca3af",
                      marginBottom: 12,
                    }}
                  >
                    The backend uses a{" "}
                    <span style={{ color: "#e5e7eb" }}>
                      TF‑IDF + Logistic Regression
                    </span>{" "}
                    pipeline enriched with engineered features (keyword hits,
                    capitalization, URLs) to classify messages into{" "}
                    <span style={{ color: LABEL_COLORS.SAFE }}>SAFE</span>,{" "}
                    <span style={{ color: LABEL_COLORS.SUSPICIOUS }}>
                      SUSPICIOUS
                    </span>
                    , and{" "}
                    <span style={{ color: LABEL_COLORS.FRAUD }}>FRAUD</span>.
                  </p>
                  <ul
                    style={{
                      fontSize: "0.8rem",
                      color: "#9ca3af",
                      paddingLeft: "1.1rem",
                      lineHeight: 1.5,
                    }}
                  >
                    <li>Supports both single-message and bulk CSV analysis.</li>
                    <li>
                      Returns a numeric fraud score plus a confidence value.
                    </li>
                    <li>
                      Surfaces matched high‑risk terms so analysts can quickly
                      review why a message was flagged.
                    </li>
                  </ul>
                </div>

                <div
                  style={{
                    padding: "1rem",
                    borderRadius: "0.9rem",
                    background: "#020617",
                    border: "1px solid #1f2937",
                  }}
                >
                  <h2
                    style={{
                      fontSize: "0.95rem",
                      fontWeight: 600,
                      marginBottom: 6,
                    }}
                  >
                    Recent single analysis
                  </h2>
                  {singleResult ? (
                    <>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: 8,
                          gap: 8,
                        }}
                      >
                        <RiskBadge label={singleResult.label} />
                        <span
                          style={{
                            fontSize: "0.75rem",
                            color: "#9ca3af",
                          }}
                        >
                          Confidence:{" "}
                          <span style={{ color: "#e5e7eb" }}>
                            {singleResult.confidence ?? "—"}%
                          </span>
                        </span>
                      </div>
                      <Gauge score={singleResult.score} />
                      <div
                        style={{
                          marginTop: 12,
                          padding: "0.6rem 0.7rem",
                          borderRadius: "0.6rem",
                          background: "#020617",
                          border: "1px solid #1f2937",
                          fontSize: "0.8rem",
                          maxHeight: 120,
                          overflow: "auto",
                        }}
                      >
                        <HighlightedMessage
                          message={singleText}
                          flagged={singleResult.flagged_terms}
                        />
                      </div>
                      {singleResult.flagged_terms?.length > 0 && (
                        <div
                          style={{
                            marginTop: 8,
                            fontSize: "0.75rem",
                            color: "#9ca3af",
                          }}
                        >
                          Flagged terms:{" "}
                          {singleResult.flagged_terms
                            .map((t) => `“${t}”`)
                            .join(", ")}
                        </div>
                      )}
                    </>
                  ) : (
                    <p
                      style={{
                        fontSize: "0.8rem",
                        color: "#6b7280",
                      }}
                    >
                      Run a <span style={{ color: "#e5e7eb" }}>Single Message</span>{" "}
                      analysis to see a detailed breakdown here.
                    </p>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeTab === "single" && (
            <section
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(0, 1.4fr) minmax(0, 1.1fr)",
                gap: "1.1rem",
                alignItems: "flex-start",
              }}
            >
              <form
                onSubmit={handleAnalyzeSingle}
                style={{
                  padding: "1rem",
                  borderRadius: "0.9rem",
                  background: "#020617",
                  border: "1px solid #1f2937",
                }}
              >
                <h2
                  style={{
                    fontSize: "0.95rem",
                    fontWeight: 600,
                    marginBottom: 4,
                  }}
                >
                  Analyze single SMS
                </h2>
                <p
                  style={{
                    fontSize: "0.8rem",
                    color: "#9ca3af",
                    marginBottom: 10,
                  }}
                >
                  Paste any SMS content (e.g. banking, OTP, offer, lottery) and
                  SMSGuard will assign a fraud score and highlight risky tokens.
                </p>
                <label
                  style={{
                    display: "block",
                    fontSize: "0.75rem",
                    color: "#9ca3af",
                    marginBottom: 4,
                  }}
                >
                  Message
                </label>
                <textarea
                  value={singleText}
                  onChange={(e) => setSingleText(e.target.value)}
                  rows={6}
                  placeholder="E.g. URGENT: Your account suspended. Verify now at bit.ly/secure to avoid termination."
                  style={{
                    width: "100%",
                    resize: "vertical",
                    borderRadius: "0.6rem",
                    border: "1px solid #1f2937",
                    padding: "0.6rem 0.7rem",
                    fontSize: "0.85rem",
                    background: "#020617",
                    color: "#e5e7eb",
                    outline: "none",
                    boxShadow: "0 0 0 1px transparent",
                  }}
                  onFocus={(e) =>
                    (e.target.style.boxShadow = "0 0 0 1px #22c55e66")
                  }
                  onBlur={(e) =>
                    (e.target.style.boxShadow = "0 0 0 1px transparent")
                  }
                />
                {singleError && (
                  <div
                    style={{
                      marginTop: 8,
                      fontSize: "0.75rem",
                      color: "#f97316",
                    }}
                  >
                    {singleError}
                  </div>
                )}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginTop: 10,
                    gap: 8,
                  }}
                >
                  <button
                    type="submit"
                    disabled={singleLoading}
                    style={{
                      border: "none",
                      outline: "none",
                      cursor: singleLoading ? "default" : "pointer",
                      padding: "0.55rem 1rem",
                      borderRadius: "999px",
                      fontSize: "0.8rem",
                      fontWeight: 600,
                      color: "#f9fafb",
                      background: "linear-gradient(135deg, #22c55e, #16a34a)",
                      boxShadow: "0 12px 35px rgba(34,197,94,0.4)",
                      opacity: singleLoading ? 0.6 : 1,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    {singleLoading ? "Analyzing…" : "Analyze message"}
                  </button>
                  <span
                    style={{
                      fontSize: "0.7rem",
                      color: "#6b7280",
                    }}
                  >
                    Backend: POST <code>/analyze</code>
                  </span>
                </div>
              </form>

              <div
                style={{
                  padding: "1rem",
                  borderRadius: "0.9rem",
                  background: "#020617",
                  border: "1px solid #1f2937",
                }}
              >
                <h2
                  style={{
                    fontSize: "0.95rem",
                    fontWeight: 600,
                    marginBottom: 8,
                  }}
                >
                  Result
                </h2>
                {singleResult ? (
                  <>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: 10,
                        gap: 8,
                      }}
                    >
                      <RiskBadge label={singleResult.label} />
                      <div
                        style={{
                          fontSize: "0.75rem",
                          color: "#9ca3af",
                        }}
                      >
                        Confidence:{" "}
                        <span style={{ color: "#e5e7eb" }}>
                          {singleResult.confidence ?? "—"}%
                        </span>
                      </div>
                    </div>
                    <Gauge score={singleResult.score} />
                    <div
                      style={{
                        marginTop: 12,
                        padding: "0.6rem 0.7rem",
                        borderRadius: "0.6rem",
                        background: "#020617",
                        border: "1px solid #1f2937",
                        fontSize: "0.8rem",
                        maxHeight: 150,
                        overflow: "auto",
                      }}
                    >
                      <HighlightedMessage
                        message={singleText}
                        flagged={singleResult.flagged_terms}
                      />
                    </div>
                    {singleResult.flagged_terms?.length > 0 && (
                      <div
                        style={{
                          marginTop: 8,
                          fontSize: "0.75rem",
                          color: "#9ca3af",
                        }}
                      >
                        Flagged terms:{" "}
                        {singleResult.flagged_terms
                          .map((t) => `“${t}”`)
                          .join(", ")}
                      </div>
                    )}
                  </>
                ) : (
                  <p
                    style={{
                      fontSize: "0.8rem",
                      color: "#6b7280",
                    }}
                  >
                    No message analyzed yet. Submit an SMS on the left to see
                    classification, fraud score, and highlighted tokens.
                  </p>
                )}
              </div>
            </section>
          )}

          {activeTab === "bulk" && (
            <section
              style={{
                padding: "1rem",
                borderRadius: "0.9rem",
                background: "#020617",
                border: "1px solid #1f2937",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  gap: 10,
                  marginBottom: 10,
                }}
              >
                <div>
                  <h2
                    style={{
                      fontSize: "0.95rem",
                      fontWeight: 600,
                      marginBottom: 4,
                    }}
                  >
                    Bulk CSV upload
                  </h2>
                  <p
                    style={{
                      fontSize: "0.8rem",
                      color: "#9ca3af",
                    }}
                  >
                    Upload a CSV with a column like <code>message</code>,{" "}
                    <code>sms</code>, <code>text</code> or <code>body</code>. The API
                    will auto‑detect the message column.
                  </p>
                </div>
                <div
                  style={{
                    fontSize: "0.75rem",
                    color: "#6b7280",
                    textAlign: "right",
                  }}
                >
                  Backend: POST <code>/analyze/bulk</code>
                  <br />
                  Response includes per‑row label, score, and flagged terms.
                </div>
              </div>

              <form
                onSubmit={handleAnalyzeBulk}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 10,
                  marginBottom: 10,
                }}
              >
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => setBulkFile(e.target.files?.[0] || null)}
                  style={{
                    fontSize: "0.8rem",
                    color: "#e5e7eb",
                    maxWidth: 260,
                  }}
                />
                <button
                  type="submit"
                  disabled={bulkLoading}
                  style={{
                    border: "none",
                    outline: "none",
                    cursor: bulkLoading ? "default" : "pointer",
                    padding: "0.5rem 0.9rem",
                    borderRadius: "999px",
                    fontSize: "0.8rem",
                    fontWeight: 600,
                    color: "#f9fafb",
                    background: "linear-gradient(135deg, #22c55e, #16a34a)",
                    boxShadow: "0 12px 35px rgba(34,197,94,0.4)",
                    opacity: bulkLoading ? 0.6 : 1,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {bulkLoading ? "Analyzing CSV…" : "Analyze CSV"}
                </button>

                {bulkData?.results?.length > 0 && (
                  <button
                    type="button"
                    onClick={exportBulkToCsv}
                    style={{
                      border: "1px solid #374151",
                      outline: "none",
                      cursor: "pointer",
                      padding: "0.45rem 0.9rem",
                      borderRadius: "999px",
                      fontSize: "0.8rem",
                      color: "#e5e7eb",
                      background: "#020617",
                    }}
                  >
                    Export results CSV
                  </button>
                )}
              </form>

              {bulkError && (
                <div
                  style={{
                    marginBottom: 10,
                    fontSize: "0.75rem",
                    color: "#f97316",
                  }}
                >
                  {bulkError}
                </div>
              )}

              {bulkLoading && (
                <div
                  style={{
                    marginBottom: 10,
                    fontSize: "0.8rem",
                    color: "#9ca3af",
                  }}
                >
                  Uploading and scoring messages… This may take a moment for
                  large files.
                </div>
              )}

              {bulkData ? (
                <>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 10,
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: 10,
                    }}
                  >
                    <div
                      style={{
                        fontSize: "0.8rem",
                        color: "#9ca3af",
                      }}
                    >
                      <span style={{ color: "#e5e7eb" }}>{bulkData.total}</span>{" "}
                      messages analyzed •{" "}
                      <span style={{ color: LABEL_COLORS.FRAUD }}>
                        {bulkData.fraud} fraud
                      </span>
                      ,{" "}
                      <span style={{ color: LABEL_COLORS.SUSPICIOUS }}>
                        {bulkData.suspicious} suspicious
                      </span>
                      ,{" "}
                      <span style={{ color: LABEL_COLORS.SAFE }}>
                        {bulkData.safe} safe
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: 6,
                        flexWrap: "wrap",
                      }}
                    >
                      {["ALL", "FRAUD", "SUSPICIOUS", "SAFE"].map((val) => {
                        const active = bulkFilter === val;
                        const color = LABEL_COLORS[val] || "#9ca3af";
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setBulkFilter(val)}
                            style={{
                              border: "none",
                              outline: "none",
                              cursor: "pointer",
                              padding: "0.3rem 0.7rem",
                              borderRadius: "999px",
                              fontSize: "0.75rem",
                              fontWeight: 600,
                              background: active ? color : "#020617",
                              color: active ? "#f9fafb" : "#9ca3af",
                              border: active ? "none" : "1px solid #374151",
                            }}
                          >
                            {val}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    style={{
                      borderRadius: "0.75rem",
                      border: "1px solid #1f2937",
                      overflow: "hidden",
                      maxHeight: 420,
                      overflowY: "auto",
                    }}
                  >
                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: "0.8rem",
                      }}
                    >
                      <thead
                        style={{
                          position: "sticky",
                          top: 0,
                          background: "#020617ee",
                          backdropFilter: "blur(8px)",
                          zIndex: 1,
                        }}
                      >
                        <tr>
                          <th
                            style={{
                              textAlign: "left",
                              padding: "0.5rem 0.6rem",
                              borderBottom: "1px solid #1f2937",
                              color: "#9ca3af",
                            }}
                          >
                            #
                          </th>
                          <th
                            style={{
                              textAlign: "left",
                              padding: "0.5rem 0.6rem",
                              borderBottom: "1px solid #1f2937",
                              color: "#9ca3af",
                            }}
                          >
                            Label
                          </th>
                          <th
                            style={{
                              textAlign: "left",
                              padding: "0.5rem 0.6rem",
                              borderBottom: "1px solid #1f2937",
                              color: "#9ca3af",
                            }}
                          >
                            Score
                          </th>
                          <th
                            style={{
                              textAlign: "left",
                              padding: "0.5rem 0.6rem",
                              borderBottom: "1px solid #1f2937",
                              color: "#9ca3af",
                            }}
                          >
                            Message
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredBulkResults().map((row) => (
                          <tr
                            key={row.id}
                            style={{
                              borderBottom: "1px solid #020617",
                            }}
                          >
                            <td
                              style={{
                                padding: "0.45rem 0.6rem",
                                color: "#6b7280",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {row.id}
                            </td>
                            <td
                              style={{
                                padding: "0.45rem 0.6rem",
                                whiteSpace: "nowrap",
                              }}
                            >
                              <RiskBadge label={row.label} />
                            </td>
                            <td
                              style={{
                                padding: "0.45rem 0.6rem",
                                whiteSpace: "nowrap",
                                color: "#e5e7eb",
                              }}
                            >
                              {row.score ?? "—"}%
                            </td>
                            <td
                              style={{
                                padding: "0.45rem 0.6rem",
                                color: "#d1d5db",
                              }}
                            >
                              <HighlightedMessage
                                message={row.message}
                                flagged={row.flagged_terms}
                              />
                            </td>
                          </tr>
                        ))}
                        {filteredBulkResults().length === 0 && (
                          <tr>
                            <td
                              colSpan={4}
                              style={{
                                padding: "0.7rem 0.6rem",
                                fontSize: "0.8rem",
                                color: "#6b7280",
                              }}
                            >
                              No messages match the current filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <p
                  style={{
                    fontSize: "0.8rem",
                    color: "#6b7280",
                    marginTop: 4,
                  }}
                >
                  No CSV analyzed yet. Upload a file above to see per‑row fraud
                  scores, labels, and highlighted risky tokens.
                </p>
              )}
            </section>
          )}
        </main>
      </div>

      <style>
        {`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}
      </style>
    </div>
  );
}

export default App;

