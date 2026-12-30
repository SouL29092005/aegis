import { useEffect, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Clock3,
  Fingerprint,
  ScanFace,
  UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../services/api";
import type { Analytics } from "../types/api";
import { MetricCard } from "../components/MetricCard";
import { StatePanel } from "../components/StatePanel";

function timeAgo(value: string) {
  const elapsed = Math.max(0, Date.now() - new Date(value).getTime());
  if (elapsed < 60_000) return "just now";
  if (elapsed < 3_600_000) return `${Math.floor(elapsed / 60_000)} min ago`;
  if (elapsed < 86_400_000) return `${Math.floor(elapsed / 3_600_000)} hr ago`;
  return new Date(value).toLocaleDateString();
}

export function Dashboard() {
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api
      .analytics()
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <StatePanel loading={loading} error={error}>
      <>
        {!data && (
          <div className="state-panel">No analytics are available.</div>
        )}
        {data && (
          <>
            <div className="metric-grid">
              <MetricCard
                label="Enrolled people"
                value={data.total_users.toLocaleString()}
                note="Consenting profiles"
                icon={UsersRound}
                accent="mint"
              />
              <MetricCard
                label="Recognition events"
                value={data.total_events.toLocaleString()}
                note="Recorded face observations"
                icon={ScanFace}
                accent="violet"
              />
              <MetricCard
                label="Known / unknown"
                value={`${data.known_events} / ${data.unknown_events}`}
                note="Known matches / unknown faces"
                icon={Fingerprint}
                accent="blue"
              />
              <MetricCard
                label="Average latency"
                value={
                  data.average_latency_ms === null
                    ? "—"
                    : `${data.average_latency_ms} ms`
                }
                note="Measured from live requests"
                icon={Clock3}
                accent="amber"
              />
            </div>
            <div className="dashboard-grid">
              <section className="panel chart-panel">
                <div className="panel-heading">
                  <div>
                    <div className="section-kicker">ACTIVITY</div>
                    <h2>Recognition volume</h2>
                    <p>Events recorded over the last 7 days</p>
                  </div>
                  <span className="range-select">
                    Last 7 days <ArrowDownRight size={14} />
                  </span>
                </div>
                <div className="chart-area">
                  {data.activity_by_day.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={data.activity_by_day}
                        margin={{ top: 14, right: 12, bottom: 0, left: -18 }}
                      >
                        <defs>
                          <linearGradient
                            id="activityFill"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#79f2c0"
                              stopOpacity={0.25}
                            />
                            <stop
                              offset="95%"
                              stopColor="#79f2c0"
                              stopOpacity={0}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid stroke="#252d3b" vertical={false} />
                        <XAxis
                          dataKey="date"
                          tickFormatter={(value: string) =>
                            new Date(value).toLocaleDateString(undefined, {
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
                            color: "#e7edf5",
                          }}
                          labelFormatter={(value) =>
                            new Date(String(value)).toLocaleDateString()
                          }
                        />
                        <Area
                          type="monotone"
                          dataKey="events"
                          stroke="#79f2c0"
                          strokeWidth={2.5}
                          fill="url(#activityFill)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="chart-empty">
                      <div className="chart-empty-icon">
                        <Activity size={20} />
                      </div>
                      <strong>No activity yet</strong>
                      <span>
                        Recognition events will appear here after a live
                        session.
                      </span>
                      <Link to="/recognition">
                        Start a session <ArrowRight size={14} />
                      </Link>
                    </div>
                  )}
                </div>
                <div className="chart-legend">
                  <span>
                    <i className="legend-mint" /> Recognition events
                  </span>
                  <span>Live data · no sample values</span>
                </div>
              </section>
              <section className="panel activity-panel">
                <div className="panel-heading">
                  <div>
                    <div className="section-kicker">LIVE FEED</div>
                    <h2>Recent activity</h2>
                  </div>
                  <Link className="text-link" to="/analytics">
                    View analytics <ArrowRight size={14} />
                  </Link>
                </div>
                {data.recent_activity.length ? (
                  <div className="activity-list">
                    {data.recent_activity.slice(0, 6).map((event, index) => (
                      <div
                        className="activity-row"
                        key={`${event.event_id}-${index}`}
                      >
                        <div
                          className={`activity-avatar ${event.status === "known" ? "activity-known" : "activity-unknown"}`}
                        >
                          {event.status === "known" ? (
                            <Fingerprint size={16} />
                          ) : (
                            <ScanFace size={16} />
                          )}
                        </div>
                        <div className="activity-detail">
                          <strong>
                            {event.name ??
                              (event.status === "deleted"
                                ? "Enrollment removed"
                                : "Unknown person")}
                          </strong>
                          <span>
                            {event.status === "known"
                              ? `ID ${event.user_id}`
                              : event.status === "deleted"
                                ? "Biometric association deleted"
                                : "No enrolled match"}
                          </span>
                        </div>
                        <div className="activity-trailing">
                          <span
                            className={`status-pill status-${event.status}`}
                          >
                            {event.status}
                          </span>
                          <time>{timeAgo(event.created_at)}</time>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="activity-empty">
                    <div className="empty-ring">
                      <Activity size={19} />
                    </div>
                    <strong>Your activity feed is quiet</strong>
                    <span>
                      Run a live recognition session to see events here.
                    </span>
                  </div>
                )}
                <Link className="activity-bottom-link" to="/recognition">
                  Open live recognition <ArrowUpRight size={15} />
                </Link>
              </section>
            </div>
            <section className="quick-actions">
              <div>
                <div className="section-kicker">GET STARTED</div>
                <h2>Continue building your workspace</h2>
                <p>
                  Enroll only people who have explicitly agreed to biometric
                  processing.
                </p>
              </div>
              <div className="quick-action-buttons">
                <Link to="/enrollment" className="button button-primary">
                  <UsersRound size={16} /> Enroll a person
                </Link>
                <Link to="/recognition" className="button button-secondary">
                  <ScanFace size={16} /> Start recognition
                </Link>
              </div>
            </section>
          </>
        )}
      </>
    </StatePanel>
  );
}
