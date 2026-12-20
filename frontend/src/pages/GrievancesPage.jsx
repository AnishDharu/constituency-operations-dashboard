import { Fragment, useEffect, useState } from "react";
import AddGrievanceModal from "../components/AddGrievanceModal.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { apiRequest } from "../services/api.js";

const PAGE_LIMIT = 10;

function hasSavedDraft(username) {
  if (!username) return false;
  try {
    const raw = localStorage.getItem(`grievance_draft_${username}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed?.form || typeof parsed.form !== "object") return false;
    return Object.values(parsed.form).some(
      (value) => String(value || "").trim() !== ""
    );
  } catch {
    return false;
  }
}

function getSentimentClass(sentiment) {
  if (sentiment === "Positive") return "sentiment-badge-positive";
  if (sentiment === "Negative") return "sentiment-badge-negative";
  return "sentiment-badge-neutral";
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString();
}

export default function GrievancesPage() {
  const { token, username, isCoordinator } = useAuth();

  const [wards, setWards] = useState([]);
  const [wardsError, setWardsError] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [wardFilter, setWardFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  const [pageData, setPageData] = useState({
    items: [],
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [draftExists, setDraftExists] = useState(() => hasSavedDraft(username));

  // Fetch ward dropdown options from the public constituency endpoint.
  useEffect(() => {
    const controller = new AbortController();

    async function loadWards() {
      setWardsError("");
      try {
        const data = await apiRequest("/api/constituency", {
          auth: false,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setWards(data.wards || []);
        }
      } catch (err) {
        if (controller.signal.aborted || err.name === "AbortError") return;
        setWardsError(
          err.message || "Failed to load ward options. Ward filtering and creation may be unavailable."
        );
      }
    }

    loadWards();
    return () => controller.abort();
  }, []);

  // Debounce search input by 300ms and reset to page 1 when the term changes.
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return;

    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  // Fetch filtered, paginated grievances with AbortController + stale guard.
  useEffect(() => {
    let isActive = true;
    const controller = new AbortController();

    async function loadGrievances() {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();
      if (debouncedSearch) params.set("search", debouncedSearch);
      if (wardFilter) params.set("ward_id", wardFilter);
      if (statusFilter) params.set("status", statusFilter);
      params.set("page", String(page));
      params.set("limit", String(PAGE_LIMIT));

      try {
        const data = await apiRequest(`/api/grievances?${params.toString()}`, {
          token,
          signal: controller.signal,
        });
        if (!isActive || controller.signal.aborted) return;

        if (data.total_pages > 0 && page > data.total_pages) {
          setPage(data.total_pages);
          return;
        }

        setPageData({
          items: data.items || [],
          total: data.total || 0,
          totalPages: data.total_pages || 0,
        });
      } catch (err) {
        if (!isActive || controller.signal.aborted || err.name === "AbortError") {
          return;
        }
        setError(err.message || "Failed to load grievances.");
      } finally {
        if (isActive && !controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadGrievances();
    return () => {
      isActive = false;
      controller.abort();
    };
  }, [token, debouncedSearch, wardFilter, statusFilter, page, reloadKey]);

  const handleWardChange = (event) => {
    setWardFilter(event.target.value);
    setPage(1);
  };

  const handleStatusFilterChange = (event) => {
    setStatusFilter(event.target.value);
    setPage(1);
  };

  const handleClearFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setWardFilter("");
    setStatusFilter("");
    setPage(1);
    setActionError("");
    setSuccessMessage("");
  };

  const handleStatusUpdate = async (grievance, newStatus) => {
    if (grievance.status === newStatus || updatingId !== null) return;

    setUpdatingId(grievance.id);
    setActionError("");
    setSuccessMessage("");

    try {
      await apiRequest(`/api/grievances/${grievance.id}/status`, {
        method: "PATCH",
        token,
        body: { status: newStatus },
      });
      setSuccessMessage(
        `Grievance #${grievance.id} updated to ${newStatus}.`
      );
      setReloadKey((prev) => prev + 1);
    } catch (err) {
      if (err.status === 401) return;
      setActionError(
        err.message || `Failed to update status for grievance #${grievance.id}.`
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCreated = (created) => {
    setShowAddModal(false);
    setActionError("");
    setSuccessMessage(
      `Grievance #${created.id} for ${created.citizen_name} was added as Pending.`
    );
    setPage(1);
    setReloadKey((prev) => prev + 1);
  };

  const handleDuplicateConflict = () => {
    setReloadKey((prev) => prev + 1);
  };

  const { items, total, totalPages } = pageData;
  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const rangeEnd = total === 0 ? 0 : Math.min(page * PAGE_LIMIT, total);
  const hasFilters = Boolean(searchInput || wardFilter || statusFilter);

  return (
    <div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div>
          <h1 className="h5 fw-bold mb-0">Grievance Management</h1>
          <div className="text-muted small">
            {isCoordinator
              ? "Search, filter, log, and update fictional demonstration grievances."
              : "Read-only access to search, filter, and browse grievances."}
          </div>
        </div>

        {isCoordinator && (
          <div className="d-flex align-items-center gap-2">
            {draftExists && (
              <span className="badge text-bg-info text-dark fw-normal">
                Draft saved
              </span>
            )}
            <button
              type="button"
              className="btn btn-navy"
              onClick={() => setShowAddModal(true)}
            >
              Add Grievance
            </button>
          </div>
        )}
      </div>

      {wardsError && (
        <div className="alert alert-warning py-2 small" role="alert">
          {wardsError}
        </div>
      )}

      {successMessage && (
        <div
          className="alert alert-success alert-dismissible py-2 small"
          role="status"
        >
          {successMessage}
          <button
            type="button"
            className="btn-close py-2"
            aria-label="Close"
            onClick={() => setSuccessMessage("")}
          />
        </div>
      )}

      {actionError && (
        <div
          className="alert alert-danger alert-dismissible py-2 small"
          role="alert"
        >
          {actionError}
          <button
            type="button"
            className="btn-close py-2"
            aria-label="Close"
            onClick={() => setActionError("")}
          />
        </div>
      )}

      <div className="app-card p-2 p-md-3 mb-3">
        <div className="row g-2 align-items-end">
          <div className="col-12 col-md-5">
            <label htmlFor="searchInput" className="form-label small fw-medium mb-1">
              Search
            </label>
            <input
              id="searchInput"
              type="search"
              className="form-control form-control-sm"
              placeholder="Search by citizen name or ward..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          <div className="col-6 col-md-3">
            <label htmlFor="wardFilter" className="form-label small fw-medium mb-1">
              Ward
            </label>
            <select
              id="wardFilter"
              className="form-select form-select-sm"
              value={wardFilter}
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

          <div className="col-6 col-md-2">
            <label htmlFor="statusFilter" className="form-label small fw-medium mb-1">
              Status
            </label>
            <select
              id="statusFilter"
              className="form-select form-select-sm"
              value={statusFilter}
              onChange={handleStatusFilterChange}
            >
              <option value="">All statuses</option>
              <option value="Pending">Pending</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>

          <div className="col-12 col-md-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm w-100"
              onClick={handleClearFilters}
              disabled={!hasFilters}
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      <div className="app-card overflow-hidden">
        {loading && items.length === 0 ? (
          <div className="d-flex justify-content-center py-5">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Loading grievances...</span>
            </div>
          </div>
        ) : error ? (
          <div className="p-3">
            <div className="alert alert-danger d-flex flex-wrap align-items-center justify-content-between gap-2 mb-0 py-2 small">
              <span>{error}</span>
              <button
                type="button"
                className="btn btn-sm btn-outline-danger"
                onClick={() => setReloadKey((prev) => prev + 1)}
              >
                Retry
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="p-3">
            <div className="empty-state text-center py-4 small">
              No matching grievances found.
            </div>
          </div>
        ) : (
          <div className="table-responsive">
            {loading && (
              <div className="px-3 py-1 bg-light border-bottom small text-muted">
                Updating results...
              </div>
            )}
            <table className="table table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Citizen</th>
                  <th>Mobile</th>
                  <th>Ward</th>
                  <th>Category</th>
                  <th>Sentiment</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th className="text-end">Notes</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const isExpanded = expandedId === item.id;
                  const isRowUpdating = updatingId === item.id;
                  const statusClass =
                    item.status === "Resolved"
                      ? "status-badge-resolved"
                      : "status-badge-pending";

                  return (
                    <Fragment key={item.id}>
                      <tr>
                        <td className="text-muted">#{item.id}</td>
                        <td className="fw-medium">{item.citizen_name}</td>
                        <td>{item.mobile}</td>
                        <td>{item.ward_name}</td>
                        <td>{item.issue_category}</td>
                        <td>
                          <span
                            className={`badge ${getSentimentClass(
                              item.sentiment
                            )}`}
                          >
                            {item.sentiment}
                          </span>
                        </td>
                        <td>
                          {isCoordinator ? (
                            <select
                              aria-label={`Status for grievance ${item.id}`}
                              className={`form-select form-select-sm fw-medium ${statusClass}`}
                              style={{ minWidth: "105px" }}
                              value={item.status}
                              disabled={isRowUpdating}
                              onChange={(e) =>
                                handleStatusUpdate(item, e.target.value)
                              }
                            >
                              <option value="Pending">Pending</option>
                              <option value="Resolved">Resolved</option>
                            </select>
                          ) : (
                            <span className={`badge ${statusClass}`}>
                              {item.status}
                            </span>
                          )}
                        </td>
                        <td className="text-nowrap">
                          {formatDate(item.created_at)}
                        </td>
                        <td className="text-end">
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() =>
                              setExpandedId(isExpanded ? null : item.id)
                            }
                          >
                            {isExpanded ? "Hide" : "View"}
                          </button>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr style={{ backgroundColor: "#f8fafc" }}>
                          <td colSpan={9} className="py-2 px-3">
                            <div className="small text-secondary">
                              <strong className="text-dark">Notes:</strong>{" "}
                              {item.notes}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 py-2 px-3 border-top" style={{ backgroundColor: "#f8fafc" }}>
          <div className="small text-muted">
            Showing {rangeStart}–{rangeEnd} of {total} grievance
            {total === 1 ? "" : "s"}
          </div>

          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
            >
              Previous
            </button>
            <span className="small fw-medium px-2">
              Page {totalPages === 0 ? 0 : page} of {totalPages}
            </span>
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm"
              disabled={totalPages === 0 || page >= totalPages || loading}
              onClick={() => setPage((prev) => prev + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {isCoordinator && showAddModal && (
        <AddGrievanceModal
          username={username}
          token={token}
          wards={wards}
          wardsError={wardsError}
          onClose={() => setShowAddModal(false)}
          onCreated={handleCreated}
          onConflict={handleDuplicateConflict}
          onDraftStatusChange={setDraftExists}
        />
      )}
    </div>
  );
}
