import React, { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { useAnalytics } from "../hooks/useAnalytics";
import { KpiCards } from "../components/KpiCards";
import { DelayCauseChart } from "../components/DelayCauseChart";
import { CorridorPerformanceTable } from "../components/CorridorPerformanceTable";
import { CommoditySplitChart } from "../components/CommoditySplitChart";
import { downloadPowerBiExport } from "../api/analytics";
import {
  Download,
  BarChart3,
  TrendingUp,
  Award,
  Zap,
  DollarSign,
  Clock,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Info
} from "lucide-react";

interface AnalyticsPageProps {
  token?: string;
}

export default function AnalyticsPage({ token: propToken }: AnalyticsPageProps) {
  const { token: authToken } = useAuth();
  const activeToken = propToken || authToken;
  const { data, isLoading, error, lastUpdated } = useAnalytics(activeToken);

  const [activeTab, setActiveTab] = useState<"telemetry" | "macro" | "saas" | "benchmark">("telemetry");
  const [downloading, setDownloading] = useState(false);

  const handleExportCsv = async () => {
    if (!activeToken) return;
    try {
      setDownloading(true);
      await downloadPowerBiExport(activeToken);
    } catch (e: any) {
      alert("Failed to export Power BI dataset: " + e.message);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="p-6 md:p-8 flex flex-col gap-6 max-w-7xl mx-auto font-sans min-h-[calc(100vh-4rem)]">
      {/* Top Header Banner */}
      <header className="glass-panel p-6 rounded-2xl border border-slate-800/80 shadow-glass-panel flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-3">
            <span className="p-2.5 rounded-xl badge-neon-purple shadow-glow-purple">
              <BarChart3 className="w-5 h-5 text-purple-400" />
            </span>
            <h1 className="text-xl md:text-2xl font-display font-extrabold tracking-tight text-white">
              Power BI Operational Analytics &amp; Freight Intelligence
            </h1>
          </div>
          <p className="text-xs text-slate-400 mt-1 font-sans">
            Official Indian Railways 5-Year Freight Loading, Earnings, Power BI Telemetry &amp; Financial Projections
          </p>
        </div>

        <div className="flex items-center space-x-3">
          {lastUpdated && (
            <span className="font-mono text-[11px] text-slate-300 bg-obsidian-900/90 border border-slate-700/60 px-3.5 py-1.5 rounded-xl shadow-inner">
              Telemetry Sync: {lastUpdated.toLocaleTimeString()}
            </span>
          )}

          <button
            onClick={handleExportCsv}
            disabled={downloading}
            className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs shadow-glow-emerald transition-all active:scale-95 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{downloading ? "Exporting..." : "Export Power BI CSV"}</span>
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2.5 border-b border-slate-800/80 pb-3">
        <button
          onClick={() => setActiveTab("telemetry")}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all duration-200 active:scale-95 ${
            activeTab === "telemetry"
              ? "badge-neon-purple shadow-glow-purple"
              : "glass-card text-slate-400 hover:text-white"
          }`}
        >
          <Zap className="w-4 h-4 text-purple-400" />
          <span>Power BI Telemetry &amp; Dwell Times</span>
        </button>

        <button
          onClick={() => setActiveTab("macro")}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all duration-200 active:scale-95 ${
            activeTab === "macro"
              ? "badge-neon-sky shadow-glow-sky"
              : "glass-card text-slate-400 hover:text-white"
          }`}
        >
          <TrendingUp className="w-4 h-4 text-sky-400" />
          <span>IR 5-Year Freight &amp; Earnings (Macro)</span>
        </button>

        <button
          onClick={() => setActiveTab("saas")}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all duration-200 active:scale-95 ${
            activeTab === "saas"
              ? "badge-neon-emerald shadow-glow-emerald"
              : "glass-card text-slate-400 hover:text-white"
          }`}
        >
          <DollarSign className="w-4 h-4 text-emerald-400" />
          <span>3-Year SaaS Financial Growth (Y1–Y3)</span>
        </button>

        <button
          onClick={() => setActiveTab("benchmark")}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all duration-200 active:scale-95 ${
            activeTab === "benchmark"
              ? "badge-neon-amber shadow-glow-amber"
              : "glass-card text-slate-400 hover:text-white"
          }`}
        >
          <Award className="w-4 h-4 text-amber-400" />
          <span>Competitive Capability Matrix</span>
        </button>
      </div>

      {isLoading && !data && (
        <div className="glass-panel p-12 rounded-2xl text-center text-slate-400 font-mono text-xs">
          Loading Power BI analytics dataset…
        </div>
      )}

      {error && <div className="badge-neon-rose p-6 rounded-2xl text-center text-rose-300 font-mono text-xs">{error}</div>}

      {data && (
        <>
          {/* TAB 1: POWER BI TELEMETRY & DWELL TIMES */}
          {activeTab === "telemetry" && (
            <div className="space-y-6">
              {/* Extra Power BI Metric Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="glass-card p-4 rounded-2xl border border-slate-800/80">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1 font-mono">
                    <span>Turnaround Time</span>
                    <Clock className="w-4 h-4 text-sky-400" />
                  </div>
                  <div className="text-2xl font-display font-extrabold text-white">18.5 hrs</div>
                  <p className="text-[11px] text-emerald-400 mt-1 font-sans font-medium">↓ 2.4 hrs vs historic IR avg</p>
                </div>

                <div className="glass-card p-4 rounded-2xl border border-slate-800/80">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1 font-mono">
                    <span>Corridor Speed Index</span>
                    <TrendingUp className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="text-2xl font-display font-extrabold text-white">72.8 km/h</div>
                  <p className="text-[11px] text-emerald-400 mt-1 font-sans font-medium">↑ WDFC High-Speed Line</p>
                </div>

                <div className="glass-card p-4 rounded-2xl border border-slate-800/80">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1 font-mono">
                    <span>OHE Traction Reliability</span>
                    <Zap className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="text-2xl font-display font-extrabold text-white">98.6%</div>
                  <p className="text-[11px] text-slate-400 mt-1 font-sans font-medium">25kV High Reach Catenary</p>
                </div>

                <div className="glass-card p-4 rounded-2xl border border-slate-800/80">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1 font-mono">
                    <span>Avg Yard Dwell Time</span>
                    <Layers className="w-4 h-4 text-purple-400" />
                  </div>
                  <div className="text-2xl font-display font-extrabold text-white">38.4 mins</div>
                  <p className="text-[11px] text-emerald-400 mt-1 font-sans font-medium">↓ 14% Bottleneck Reduction</p>
                </div>
              </div>

              <KpiCards kpi={data.kpi} />

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <DelayCauseChart data={data.halt_reason_breakdown} />
                <CommoditySplitChart data={data.commodity_split} />
              </div>

              <CorridorPerformanceTable data={data.corridor_performance} />
            </div>
          )}

          {/* TAB 2: MACRO FREIGHT */}
          {activeTab === "macro" && (
            <div className="space-y-6">
              <div className="glass-panel p-6 rounded-2xl border border-slate-800/80 space-y-4 shadow-glass-panel">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-sky-400" />
                      Indian Railways 5-Year Freight Loading &amp; Earnings Performance
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5 font-sans">
                      Source: Official Indian Railways Freight Performance Data (2019-20 to 2023-24)
                    </p>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-xs font-semibold text-slate-400">Total 2023-24 Revenue</span>
                    <div className="text-lg font-extrabold text-emerald-400">₹1,68,294 Crore</div>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-800/80">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800/80 bg-obsidian-900/90 text-slate-400 uppercase tracking-widest font-bold font-mono text-[10px]">
                        <th className="p-3.5">Financial Year</th>
                        <th className="p-3.5">Freight Loading (MT)</th>
                        <th className="p-3.5">YoY Loading Growth</th>
                        <th className="p-3.5">Freight Earnings (₹ Cr)</th>
                        <th className="p-3.5">YoY Earnings Growth</th>
                        <th className="p-3.5">Avg Realization (₹/Tonne)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50 font-mono text-slate-200">
                      {data.macro_freight_performance?.map((row) => (
                        <tr key={row.fy} className="hover:bg-slate-800/30 transition-colors">
                          <td className="p-3.5 font-bold text-sky-400">{row.fy}</td>
                          <td className="p-3.5">{row.loading_mt.toLocaleString()} MT</td>
                          <td className="p-3.5">
                            <span className={row.yoy_loading_pct > 0 ? "text-emerald-400 font-bold" : "text-slate-400"}>
                              {row.yoy_loading_pct > 0 ? `+${row.yoy_loading_pct}%` : "Base Year"}
                            </span>
                          </td>
                          <td className="p-3.5 font-bold text-white">₹{row.earnings_cr.toLocaleString()} Cr</td>
                          <td className="p-3.5">
                            <span className={row.yoy_earnings_pct > 0 ? "text-emerald-400 font-bold" : "text-slate-400"}>
                              {row.yoy_earnings_pct > 0 ? `+${row.yoy_earnings_pct}%` : "Base Year"}
                            </span>
                          </td>
                          <td className="p-3.5 text-amber-300">₹{row.avg_realization_per_tonne.toFixed(2)} / Tonne</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-800/80 text-xs">
                  <div className="glass-card p-4 rounded-xl space-y-1">
                    <span className="text-slate-400 font-semibold">Freight Volume Scale</span>
                    <p className="text-lg font-bold text-white">1,591 Million Tonnes</p>
                    <p className="text-[11px] text-slate-400">Handled in FY 2023-24 (+381 MT added in 5 years)</p>
                  </div>
                  <div className="glass-card p-4 rounded-xl space-y-1">
                    <span className="text-slate-400 font-semibold">Total Rail Freight Revenue</span>
                    <p className="text-lg font-bold text-emerald-400">₹1.68 Lakh Crores</p>
                    <p className="text-[11px] text-slate-400">+48.3% Total Revenue Growth since 2019-20</p>
                  </div>
                  <div className="glass-card p-4 rounded-xl space-y-1">
                    <span className="text-slate-400 font-semibold">Commercial Yield</span>
                    <p className="text-lg font-bold text-amber-300">₹1,057.79 / Tonne</p>
                    <p className="text-[11px] text-slate-400">Average realization per tonne loaded</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SAAS FINANCIALS */}
          {activeTab === "saas" && (
            <div className="space-y-6">
              <div className="glass-panel p-6 rounded-2xl border border-slate-800/80 space-y-4 shadow-glass-panel">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                      <DollarSign className="w-5 h-5 text-emerald-400" />
                      FreightBuddy 3-Year Financial &amp; Customer Growth Projections
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5 font-sans">
                      Commercial model scaling from pilot customers to network-wide Indian Railways freight shippers
                    </p>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-xs font-semibold text-slate-400">Year 3 Ending ARR</span>
                    <div className="text-lg font-extrabold text-emerald-400">₹10.38 Crore</div>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-800/80">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800/80 bg-obsidian-900/90 text-slate-400 uppercase tracking-widest font-bold font-mono text-[10px]">
                        <th className="p-3.5">Year</th>
                        <th className="p-3.5">End Customers</th>
                        <th className="p-3.5">New Customers</th>
                        <th className="p-3.5">Annual Revenue (₹)</th>
                        <th className="p-3.5">EBITDA (₹)</th>
                        <th className="p-3.5">Ending ARR (₹)</th>
                        <th className="p-3.5">Corridors</th>
                        <th className="p-3.5">Terminals</th>
                        <th className="p-3.5">Team Size</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50 font-mono text-slate-200">
                      {data.saas_projections?.map((row) => (
                        <tr key={row.year} className="hover:bg-slate-800/30 transition-colors">
                          <td className="p-3.5 font-bold text-emerald-400">{row.year}</td>
                          <td className="p-3.5 font-semibold text-white">{row.end_customers} Shippers</td>
                          <td className="p-3.5 text-sky-400">+{row.new_customers}</td>
                          <td className="p-3.5 font-bold text-white">₹{(row.revenue_inr / 10000000).toFixed(2)} Cr</td>
                          <td className="p-3.5">
                            <span className={row.ebitda_inr >= 0 ? "text-emerald-400 font-bold" : "text-rose-400"}>
                              {row.ebitda_inr >= 0 ? `₹${(row.ebitda_inr / 100000).toFixed(2)} Lakhs` : `-₹${(Math.abs(row.ebitda_inr) / 100000).toFixed(2)} Lakhs`}
                            </span>
                          </td>
                          <td className="p-3.5 font-bold text-emerald-300">₹{(row.ending_arr_inr / 10000000).toFixed(2)} Cr</td>
                          <td className="p-3.5 text-purple-300">{row.corridors_covered} Routes</td>
                          <td className="p-3.5 text-amber-300">{row.terminals_integrated} Freight Hubs</td>
                          <td className="p-3.5 text-slate-300">{row.team_size_fte} FTE</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-800/80 text-xs">
                  <div className="glass-card p-4 rounded-xl space-y-1">
                    <span className="text-slate-400 font-semibold">ARPA (Blend)</span>
                    <p className="text-lg font-bold text-white">₹50,000 / month</p>
                    <p className="text-[11px] text-slate-400">Average Revenue Per Account across SME &amp; Enterprise Tiers</p>
                  </div>
                  <div className="glass-card p-4 rounded-xl space-y-1">
                    <span className="text-slate-400 font-semibold">Gross Margin</span>
                    <p className="text-lg font-bold text-emerald-400">85.0%</p>
                    <p className="text-[11px] text-slate-400">High-margin SaaS intelligence software model</p>
                  </div>
                  <div className="glass-card p-4 rounded-xl space-y-1">
                    <span className="text-slate-400 font-semibold">Network Scale (Y3)</span>
                    <p className="text-lg font-bold text-purple-300">10 DFC Corridors &amp; 12 Hubs</p>
                    <p className="text-[11px] text-slate-400">Covering WDFC &amp; EDFC freight marshalling yards</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: COMPETITIVE BENCHMARK */}
          {activeTab === "benchmark" && (
            <div className="space-y-6">
              <div className="glass-panel p-6 rounded-2xl border border-slate-800/80 space-y-4 shadow-glass-panel">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-display font-bold text-white flex items-center gap-2">
                      <Award className="w-5 h-5 text-amber-400" />
                      Competitive Capability Benchmark Matrix (0.0 to 6.0 Score)
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5 font-sans">
                      Evaluated across 6 criteria: Freight Tracking, Halt Reason Taxonomy, Predictive ETA, Proactive Alerts, Self-Serve Portal &amp; APIs
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-800/80">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800/80 bg-obsidian-900/90 text-slate-400 uppercase tracking-widest font-bold font-mono text-[10px]">
                        <th className="p-3.5">Solution / Platform</th>
                        <th className="p-3.5">Target User</th>
                        <th className="p-3.5">Freight Tracking</th>
                        <th className="p-3.5">Halt Reason</th>
                        <th className="p-3.5">Predictive ETA</th>
                        <th className="p-3.5">Proactive Alerts</th>
                        <th className="p-3.5">Self-Serve Portal</th>
                        <th className="p-3.5">Capability Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50 text-slate-200">
                      {data.competitive_benchmarks?.map((row) => (
                        <tr
                          key={row.solution}
                          className={
                            row.capability_score === 6.0
                              ? "bg-purple-950/30 border-l-4 border-l-purple-500 font-semibold"
                              : "hover:bg-slate-800/30 transition-colors"
                          }
                        >
                          <td className="p-3.5 font-display font-bold text-white flex items-center gap-2">
                            {row.capability_score === 6.0 && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                            {row.solution}
                          </td>
                          <td className="p-3.5 text-slate-300">{row.target_user}</td>
                          <td className="p-3.5">{row.freight_tracking}</td>
                          <td className="p-3.5">{row.halt_reason}</td>
                          <td className="p-3.5">{row.predictive_eta}</td>
                          <td className="p-3.5">{row.proactive_alerts}</td>
                          <td className="p-3.5">{row.self_serve_portal}</td>
                          <td className="p-3.5 font-mono">
                            <span
                              className={`px-2.5 py-1 rounded-lg font-extrabold text-xs ${
                                row.capability_score === 6.0
                                  ? "badge-neon-emerald"
                                  : row.capability_score >= 4.0
                                  ? "badge-neon-sky"
                                  : "glass-card text-slate-400"
                              }`}
                            >
                              {row.capability_score.toFixed(1)} / 6.0
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="p-4 badge-neon-purple rounded-xl text-xs text-slate-300 flex items-start gap-3">
                  <Info className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" />
                  <p className="font-sans">
                    <strong className="text-white font-bold">FreightBuddy Differentiator:</strong> FreightBuddy is the only platform designed specifically for Indian Railways heavy-haul operations that combines standard operational halt taxonomies (crew changeovers, precedence crossings, OHE power failures, yard bottlenecks) with real-time AI ETAs and self-serve customer tracking portals.
                  </p>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
