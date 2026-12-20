import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { apiRequest } from "../services/api.js";

const STATUS_COLORS = {
  Resolved: "#198754",
  Pending: "#d97706",
};

function getInitials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export default function DashboardPage() {
  const navigate = useNavigate();

  const [constituency, setConstituency] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDashboard() {
      setLoading(true);
      setError("");
      try {
        const [constituencyData, analyticsData] = await Promise.all([
          apiRequest("/api/constituency", {
            auth: false,
            signal: controller.signal,
          }),
          apiRequest("/api/analytics", {
            auth: false,
            signal: controller.signal,
          }),
        ]);
        if (controller.signal.aborted) return;
        setConstituency(constituencyData);
        setAnalytics(analyticsData);
      } catch (err) {
        if (err.name === "AbortError") return;
        setError(err.message || "Failed to load constituency dashboard.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadDashboard();
    return () => controller.abort();
  }, [reloadKey]);

  if (loading) {
    return (
      <div className="d-flex justify-content-center py-5">
        <div className="spinner-border text-secondary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-danger d-flex flex-wrap align-items-center justify-content-between gap-2">
        <span>{error}</span>
        <button
          type="button"
          className="btn btn-sm btn-outline-danger"
          onClick={() => setReloadKey((prev) => prev + 1)}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!constituency || !analytics) {
    return (
      <div className="app-card p-4 text-center text-muted">
        No constituency data is available.
      </div>
    );
  }

  const statusChartData = [
    { name: "Resolved", value: constituency.resolved_grievances },
    { name: "Pending", value: constituency.pending_grievances },
  ];
  const hasGrievances = constituency.total_grievances > 0;

  return (
    <div>
      <div className="app-card p-3 mb-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div className="d-flex align-items-center gap-3">
          <div className="initials-avatar">
            {getInitials(constituency.leader_name)}
          </div>
          <div>
            <h1 className="h5 fw-bold mb-0">{constituency.leader_name}</h1>
            <div className="text-muted small">{constituency.constituency_name}</div>
          </div>
        </div>
        <span className="badge text-bg-light border text-secondary">
          Fictional Demonstration Data
        </span>
      </div>

      <div className="row g-2 g-md-3 mb-3">
        <div className="col-6 col-md-4 col-xl-2">
          <div className="app-card p-2 px-3 h-100">
            <div className="small text-muted">Total Voters</div>
            <div className="kpi-value mt-1">
              {constituency.total_voters.toLocaleString()}
            </div>
          </div>
        </div>
        <div className="col-6 col-md-4 col-xl-2">
          <div className="app-card p-2 px-3 h-100">
            <div className="small text-muted">Total Booths</div>
            <div className="kpi-value mt-1">
              {constituency.total_booths.toLocaleString()}
            </div>
          </div>
        </div>
        <div className="col-6 col-md-4 col-xl-2">
          <div className="app-card p-2 px-3 h-100">
            <div className="small text-muted">Outreach</div>
            <div className="kpi-value mt-1">
              {analytics.outreach_percentage.toFixed(2)}%
            </div>
          </div>
        </div>
        <div className="col-6 col-md-4 col-xl-2">
          <div className="app-card p-2 px-3 h-100">
            <div className="small text-muted">Total Grievances</div>
            <div className="kpi-value mt-1">
              {constituency.total_grievances}
            </div>
          </div>
        </div>
        <div className="col-6 col-md-4 col-xl-2">
          <div className="app-card kpi-accent-resolved p-2 px-3 h-100">
            <div className="small text-muted">Resolved</div>
            <div className="kpi-value text-success mt-1">
              {constituency.resolved_grievances}
            </div>
          </div>
        </div>
        <div className="col-6 col-md-4 col-xl-2">
          <div className="app-card kpi-accent-pending p-2 px-3 h-100">
            <div className="small text-muted">Pending</div>
            <div className="kpi-value mt-1" style={{ color: "#d97706" }}>
              {constituency.pending_grievances}
            </div>
          </div>
        </div>
      </div>

      <div className="row g-2 g-md-3">
        <div className="col-12 col-xl-5">
          <div className="app-card p-3 h-100">
            <h2 className="h6 fw-bold mb-2">Resolved vs Pending Grievances</h2>
            {hasGrievances ? (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="45%"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={2}
                    >
                      {statusChartData.map((entry) => (
                        <Cell key={entry.name} fill={STATUS_COLORS[entry.name]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: "0.8rem" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="text-muted text-center py-4">
                No grievances recorded yet.
              </div>
            )}
          </div>
        </div>

        <div className="col-12 col-xl-7">
          <div className="app-card p-3 h-100">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
              <h2 className="h6 fw-bold mb-0">Ward Breakdown</h2>
              <small className="text-muted">Click a ward to view analytics</small>
            </div>
            {constituency.wards.length === 0 ? (
              <div className="text-muted text-center py-4">
                No wards found.
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Ward</th>
                      <th className="text-end">Voters</th>
                      <th className="text-end">Booths</th>
                      <th className="text-end">Outreach</th>
                      <th className="text-end">Resolved</th>
                      <th className="text-end">Pending</th>
                    </tr>
                  </thead>
                  <tbody>
                    {constituency.wards.map((ward) => (
                      <tr
                        key={ward.id}
                        className="ward-row"
                        onClick={() => navigate(`/analytics?ward_id=${ward.id}`)}
                      >
                        <td className="fw-medium text-primary text-nowrap">
                          {ward.name}
                        </td>
                        <td className="text-end">
                          {ward.total_voters.toLocaleString()}
                        </td>
                        <td className="text-end">{ward.total_booths}</td>
                        <td className="text-end">
                          {ward.outreach_percentage.toFixed(2)}%
                        </td>
                        <td className="text-end text-success fw-medium">
                          {ward.resolved_grievances}
                        </td>
                        <td
                          className="text-end fw-medium"
                          style={{ color: "#d97706" }}
                        >
                          {ward.pending_grievances}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
