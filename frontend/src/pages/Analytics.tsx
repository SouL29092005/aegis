import { useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Clock3,
  Fingerprint,
  Gauge,
  Save,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MetricCard } from "../components/MetricCard";
import { StatePanel } from "../components/StatePanel";
import { api } from "../services/api";
import type { Analytics } from "../types/api";

export function AnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);
  const [threshold, setThreshold] = useState(0.4);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    api
      .analytics()
      .then((value) => {
        setData(value);
        setThreshold(value.threshold);
      })
      .catch((caught: Error) => setError(caught.message))
      .finally(() => setLoading(false));
  }, []);
  async function saveThreshold(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await api.updateThreshold(threshold);
      setThreshold(result.threshold);
      setNotice("Similarity threshold updated.");
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Threshold update failed.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <StatePanel loading={loading} error={error}>
      <>
        {data && (
          <>
            <div className="metric-grid analytics-metrics">
              <MetricCard
                label="Known events"
                value={data.known_events}
                note="Matching enrolled profile"
                icon={Fingerprint}
              />
              <MetricCard
                label="Unknown events"
                value={data.unknown_events}
                note="No match above threshold"
                icon={UsersRound}
                accent="amber"
              />
              <MetricCard
                label="Mean request latency"
                value={
                  data.average_latency_ms === null
                    ? "—"
                    : `${data.average_latency_ms} ms`
                }
                note="Recorded inference requests"
                icon={Clock3}
                accent="blue"
              />
              <MetricCard
                label="Evaluated samples"
                value={
                  data.evaluation.measured_at ? "Available" : "Not measured"
                }
                note="Labeled test data only"
                icon={BarChart3}
                accent="violet"
              />
            </div>
            <div className="analytics-grid">
              <section className="panel evaluation-panel">
                <div className="panel-heading">
                  <div>
                    <div className="section-kicker">MODEL EVALUATION</div>
                    <h2>Measured quality metrics</h2>
                    <p>
                      Only reported after running the labeled evaluation
                      pipeline.
                    </p>
                  </div>
                  <span className="measurement-tag">
                    <span /> Measured data only
                  </span>
                </div>
                {data.evaluation.measured_at ? (
                  <div className="evaluation-values">
                    {[
                      ["Precision", data.evaluation.precision],
                      ["Recall", data.evaluation.recall],
                      ["F1 score", data.evaluation.f1_score],
                    ].map(([label, value]) => (
                      <div key={String(label)}>
                        <span>{label}</span>
                        <strong>
                          {typeof value === "number"
                            ? `${(value * 100).toFixed(1)}%`
                            : "—"}
                        </strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="evaluation-empty">
                    <div className="measurement-icon">
                      <BarChart3 size={21} />
                    </div>
                    <strong>No labeled evaluation has been run</strong>
                    <span>
                      Live recognition counts are not accuracy metrics. Run the
                      provided evaluation CLI with a consented, labeled test set
                      to produce precision, recall, F1, and a confusion matrix.
                    </span>
                    <code>python -m app.ml.evaluate path\to\manifest.csv</code>
                  </div>
                )}
                {data.evaluation.confusion_matrix && (
                  <div className="confusion-matrix">
                    <h3>Confusion matrix counts</h3>
                    <div className="confusion-grid">
                      <span />
                      <strong>Predicted known</strong>
                      <strong>Predicted unknown</strong>
                      <strong>Actual known</strong>
                      <span>{data.evaluation.confusion_matrix.true_known}</span>
                      <span>
                        {data.evaluation.confusion_matrix.false_unknown}
                      </span>
                      <strong>Actual unknown</strong>
                      <span>
                        {data.evaluation.confusion_matrix.false_known}
                      </span>
                      <span>
                        {data.evaluation.confusion_matrix.true_unknown}
                      </span>
                    </div>
                  </div>
                )}
              </section>
              <section className="panel threshold-panel">
                <div className="panel-heading">
                  <div>
                    <div className="section-kicker">MATCHING CONFIGURATION</div>
                    <h2>Similarity threshold</h2>
                    <p>
                      Adjust the cosine similarity cutoff for a known match.
                    </p>
                  </div>
                  <div className="threshold-gauge">
                    <Gauge size={18} />
                  </div>
                </div>
                <form onSubmit={saveThreshold}>
                  <div className="slider-value">
                    <strong>{threshold.toFixed(2)}</strong>
                    <span>cosine similarity</span>
                  </div>
                  <input
                    aria-label="Similarity threshold"
                    className="threshold-slider"
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={threshold}
                    onChange={(event) =>
                      setThreshold(Number(event.target.value))
                    }
                  />
                  <div className="slider-labels">
                    <span>More permissive</span>
                    <span>More conservative</span>
                  </div>
                  <button
                    className="button button-primary full-width"
                    disabled={saving}
                  >
                    <Save size={15} />
                    {saving ? "Saving…" : "Save threshold"}
                  </button>
                </form>
                <div className="threshold-warning">
                  <ShieldCheck size={15} />
                  <span>
                    Choose this value using a validation set representative of
                    your deployment. A higher score does not guarantee identity.
                  </span>
                </div>
                {notice && (
                  <div className="inline-success form-feedback">{notice}</div>
                )}
              </section>
            </div>
            <section className="panel volume-panel">
              <div className="panel-heading">
                <div>
                  <div className="section-kicker">RECENT VOLUME</div>
                  <h2>Classification events</h2>
                </div>
                <div className="legend-pair">
                  <span>
                    <i className="legend-mint" /> Known
                  </span>
                  <span>
                    <i className="legend-amber" /> Unknown
                  </span>
                </div>
              </div>
              {data.activity_by_day.length ? (
                <ResponsiveContainer width="100%" height={230}>
                  <BarChart
                    data={data.activity_by_day}
                    margin={{ top: 12, right: 8, bottom: 0, left: -18 }}
                  >
                    <CartesianGrid stroke="#252d3b" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(v: string) =>
                        new Date(v).toLocaleDateString(undefined, {
                          weekday: "short",
                        })
                      }
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#8290a4", fontSize: 11 }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fill: "#8290a4", fontSize: 11 }}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "#151d29",
                        border: "1px solid #2a3545",
                        borderRadius: 12,
                      }}
                    />
                    <Bar
                      dataKey="events"
                      fill="#79f2c0"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="chart-empty compact-empty">
                  <Activity size={20} />
                  <span>
                    Activity appears when recognition events are recorded.
                  </span>
                </div>
              )}
            </section>
          </>
        )}
      </>
    </StatePanel>
  );
}
