import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiRequest } from "../services/api.js";

const STATUS_COLORS = {
  Resolved: "#16a34a",
  Pending: "#d97706",
};

const SENTIMENT_COLORS = {
  Positive: "#16a34a",
  Neutral: "#64748b",
  Negative: "#dc2626",
};

export default function AnalyticsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedWardId = searchParams.get("ward_id") || "";

  const [wards, setWards] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadWards() {
      try {
        const data = await apiRequest("/api/constituency", {
          auth: false,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setWards(data.wards || []);
        }
      } catch (err) {
        if (err.name === "AbortError") return;
        // Keep analytics usable even if ward options fail to load.
      }
    }

    loadWards();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadAnalytics() {
      setLoading(true);
      setError("");
      const query = selectedWardId
        ? `?ward_id=${encodeURIComponent(selectedWardId)}`
        : "";
      try {
        const data = await apiRequest(`/api/analytics${query}`, {
          auth: false,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setAnalytics(data);
      } catch (err) {
        if (err.name === "AbortError") return;
        setAnalytics(null);
        setError(err.message || "Failed to load analytics.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadAnalytics();
    return () => controller.abort();
  }, [selectedWardId]);

  const handleWardChange = (event) => {
    const value = event.target.value;
    if (value) {
      setSearchParams({ ward_id: value });
    } else {
      setSearchParams({});
    }
  };

  const statusData = analytics
    ? [
        { name: "Resolved", value: analytics.resolved_count },
        { name: "Pending", value: analytics.pending_count },
      ]
    : [];

  const sentimentData = analytics
    ? [
        { name: "Positive", percentage: analytics.sentiment_percentages.Positive },
        { name: "Neutral", percentage: analytics.sentiment_percentages.Neutral },
        { name: "Negative", percentage: analytics.sentiment_percentages.Negative },
      ]
    : [];

  const hasGrievances = Boolean(analytics && analytics.total_grievances > 0);

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
        <div>
          <h1 className="h5 fw-bold mb-0">Analytics &amp; Reports</h1>
          <div className="text-muted small">
            {analytics?.ward_name
              ? `Showing data for ${analytics.ward_name}`
              : "Showing overall constituency demonstration data"}
          </div>
        </div>

        <div className="d-flex align-items-center gap-2 flex-grow-1 flex-sm-grow-0">
          <label htmlFor="wardFilter" className="form-label mb-0 fw-medium small">
            Ward
          </label>
          <select
            id="wardFilter"
            className="form-select form-select-sm ward-select"
            value={selectedWardId}
            onChange={handleWardChange}
          >
            <option value="">All wards</option>
            {wards.map((ward) => (
              <option key={ward.id} value={String(ward.id)}>
                {ward.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && (
        <div className="d-flex justify-content-center py-4">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      )}

      {!loading && error && (
        <div className="alert alert-danger py-2 small" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && analytics && (
        <>
          <div className="row g-2 mb-2">
            <div className="col-12 col-sm-4">
              <div className="app-card py-2 px-3 h-100">
                <div className="kpi-label">Outreach Percentage</div>
                <div className="d-flex flex-wrap align-items-baseline gap-2 mt-1">
                  <span className="kpi-value" style={{ color: "#2563eb" }}>
                    {analytics.outreach_percentage.toFixed(2)}%
                  </span>
                  <span className="small text-muted">
                    {analytics.voters_contacted.toLocaleString()} /{" "}
                    {analytics.total_voters.toLocaleString()} voters
                  </span>
                </div>
              </div>
            </div>
            <div className="col-6 col-sm-4">
              <div className="app-card kpi-accent-resolved py-2 px-3 h-100">
                <div className="kpi-label">Resolved</div>
                <div className="d-flex flex-wrap align-items-baseline gap-2 mt-1">
                  <span className="kpi-value text-resolved">
                    {analytics.resolved_count}
                  </span>
                  <span className="small text-muted">
                    {analytics.resolved_percentage.toFixed(2)}%
                  </span>
                </div>
              </div>
            </div>
            <div className="col-6 col-sm-4">
              <div className="app-card kpi-accent-pending py-2 px-3 h-100">
                <div className="kpi-label">Pending</div>
                <div className="d-flex flex-wrap align-items-baseline gap-2 mt-1">
                  <span className="kpi-value text-pending">
                    {analytics.pending_count}
                  </span>
                  <span className="small text-muted">
                    {analytics.pending_percentage.toFixed(2)}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="row g-2 mb-2">
            <div className="col-12 col-md-6 col-xl-4">
              <div className="app-card py-2 px-3 h-100">
                <h2 className="section-title mb-1">Resolved vs Pending</h2>
                {hasGrievances ? (
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={statusData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="45%"
                          innerRadius={40}
                          outerRadius={64}
                          paddingAngle={2}
                        >
                          {statusData.map((entry) => (
                            <Cell
                              key={entry.name}
                              fill={STATUS_COLORS[entry.name]}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: "0.78rem" }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="empty-state text-center py-4 small">
                    No grievances recorded for this selection.
                  </div>
                )}
              </div>
            </div>

            <div className="col-12 col-md-6 col-xl-4">
              <div className="app-card py-2 px-3 h-100">
                <h2 className="section-title mb-1">Sentiment Percentages</h2>
                {hasGrievances ? (
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={sentimentData}
                        margin={{ top: 6, right: 8, bottom: -4, left: -16 }}
                      >
                        <CartesianGrid
                          stroke="#e2e8f0"
                          strokeDasharray="3 3"
                          vertical={false}
                        />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} />
                        <YAxis
                          domain={[0, 100]}
                          unit="%"
                          tick={{ fontSize: 11, fill: "#64748b" }}
                        />
                        <Tooltip formatter={(value) => [`${value}%`, "Share"]} />
                        <Bar dataKey="percentage" radius={[4, 4, 0, 0]}>
                          {sentimentData.map((entry) => (
                            <Cell
                              key={entry.name}
                              fill={SENTIMENT_COLORS[entry.name]}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="empty-state text-center py-4 small">
                    No sentiment data available.
                  </div>
                )}
              </div>
            </div>

            <div className="col-12 col-xl-4">
              <div className="app-card py-2 px-3 h-100">
                <h2 className="section-title mb-1">Top Issues by Category</h2>
                {analytics.top_issues.length > 0 ? (
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.top_issues}
                        layout="vertical"
                        margin={{ top: 4, right: 12, bottom: -4, left: 0 }}
                      >
                        <CartesianGrid
                          stroke="#e2e8f0"
                          strokeDasharray="3 3"
                          horizontal={false}
                        />
                        <XAxis
                          type="number"
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                        />
                        <YAxis
                          type="category"
                          dataKey="issue_category"
                          width={84}
                          tick={{ fontSize: 11, fill: "#475569" }}
                        />
                        <Tooltip />
                        <Bar
                          dataKey="count"
                          name="Grievances"
                          fill="#2563eb"
                          radius={[0, 4, 4, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="empty-state text-center py-4 small">
                    No issues recorded for this selection.
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="app-card py-2 px-3">
            <h2 className="section-title mb-1">Ward-Level Issue Breakdown</h2>
            {analytics.ward_issue_breakdown.length === 0 ? (
              <div className="empty-state text-center py-3 small">
                No ward breakdown available.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm compact-table align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Ward</th>
                      <th>Issues (Category: Count)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.ward_issue_breakdown.map((ward) => (
                      <tr key={ward.ward_id}>
                        <td className="fw-medium text-nowrap">{ward.ward_name}</td>
                        <td>
                          {ward.issues.length === 0 ? (
                            <span className="text-muted small">No issues</span>
                          ) : (
                            <div className="d-flex flex-wrap gap-1">
                              {ward.issues.map((issue) => (
                                <span
                                  key={issue.issue_category}
                                  className="badge text-bg-light border text-dark fw-normal"
                                >
                                  {issue.issue_category}:{" "}
                                  <strong>{issue.count}</strong>
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
