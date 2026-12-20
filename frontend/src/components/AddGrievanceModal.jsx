import { useEffect, useRef, useState } from "react";
import { apiRequest } from "../services/api.js";

const ISSUE_CATEGORIES = ["Roads", "Water Supply", "Garbage", "Electricity"];
const SENTIMENTS = ["Positive", "Neutral", "Negative"];

const EMPTY_FORM = {
  citizen_name: "",
  mobile: "",
  ward_id: "",
  issue_category: "",
  sentiment: "",
  notes: "",
};

function generateRequestId() {
  if (typeof crypto === "undefined" || typeof crypto.randomUUID !== "function") {
    throw new Error(
      "Your browser does not support secure request ID generation (crypto.randomUUID). Please use a modern browser on localhost or HTTPS."
    );
  }
  return crypto.randomUUID();
}

function emptyDraft() {
  try {
    return {
      form: { ...EMPTY_FORM },
      clientRequestId: generateRequestId(),
      restored: false,
      idError: "",
    };
  } catch (err) {
    return {
      form: { ...EMPTY_FORM },
      clientRequestId: "",
      restored: false,
      idError: err.message,
    };
  }
}

function hasFormContent(form) {
  return Object.values(form).some((value) => String(value || "").trim() !== "");
}

function loadDraft(draftKey) {
  try {
    const raw = localStorage.getItem(draftKey);
    if (!raw) return emptyDraft();

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || typeof parsed.form !== "object") {
      localStorage.removeItem(draftKey);
      return emptyDraft();
    }

    const restoredForm = {
      citizen_name: String(parsed.form.citizen_name ?? ""),
      mobile: String(parsed.form.mobile ?? ""),
      ward_id: String(parsed.form.ward_id ?? ""),
      issue_category: String(parsed.form.issue_category ?? ""),
      sentiment: String(parsed.form.sentiment ?? ""),
      notes: String(parsed.form.notes ?? ""),
    };
    const hasValidId =
      typeof parsed.client_request_id === "string" &&
      parsed.client_request_id.trim() !== "" &&
      parsed.client_request_id.length <= 100;

    if (hasValidId) {
      return {
        form: restoredForm,
        clientRequestId: parsed.client_request_id,
        restored: hasFormContent(restoredForm),
        idError: "",
      };
    }

    const fallback = emptyDraft();
    return {
      ...fallback,
      form: restoredForm,
      restored: hasFormContent(restoredForm),
    };
  } catch {
    localStorage.removeItem(draftKey);
    return emptyDraft();
  }
}

function saveDraft(draftKey, form, clientRequestId) {
  try {
    if (!hasFormContent(form)) {
      localStorage.removeItem(draftKey);
      return;
    }
    localStorage.setItem(
      draftKey,
      JSON.stringify({
        form,
        client_request_id: clientRequestId,
      })
    );
  } catch {
    // Ignore localStorage quota/privacy-mode errors.
  }
}

function clearDraft(draftKey) {
  try {
    localStorage.removeItem(draftKey);
  } catch {
    // Ignore storage errors.
  }
}

function validateForm(form, wards) {
  const errors = {};
  const trimmedName = form.citizen_name.trim();
  const trimmedMobile = form.mobile.trim();
  const trimmedNotes = form.notes.trim();
  const wardIdNum = Number(form.ward_id);

  if (!trimmedName) {
    errors.citizen_name = "Citizen name is required.";
  } else if (trimmedName.length > 120) {
    errors.citizen_name = "Citizen name must be 120 characters or fewer.";
  }

  if (!trimmedMobile) {
    errors.mobile = "Mobile number is required.";
  } else if (!/^\d{10}$/.test(trimmedMobile)) {
    errors.mobile = "Mobile number must contain exactly 10 digits.";
  }

  if (wards.length === 0) {
    errors.ward_id = "Ward options are currently unavailable.";
  } else if (!form.ward_id || !Number.isInteger(wardIdNum) || wardIdNum <= 0) {
    errors.ward_id = "Please select a ward.";
  } else if (!wards.some((w) => w.id === wardIdNum)) {
    errors.ward_id = "Selected ward is not valid.";
  }

  if (!ISSUE_CATEGORIES.includes(form.issue_category)) {
    errors.issue_category = "Please select a valid issue category.";
  }

  if (!SENTIMENTS.includes(form.sentiment)) {
    errors.sentiment = "Please select a valid sentiment.";
  }

  if (!trimmedNotes) {
    errors.notes = "Notes are required.";
  }

  return errors;
}

export default function AddGrievanceModal({
  username,
  token,
  wards,
  wardsError,
  onClose,
  onCreated,
  onConflict,
  onDraftStatusChange,
}) {
  const draftKey = `grievance_draft_${username}`;
  const isSubmittingRef = useRef(false);

  const [draft, setDraft] = useState(() => loadDraft(draftKey));
  const { form, clientRequestId, restored: draftRestored, idError } = draft;
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const wardsUnavailable = wards.length === 0;
  const submitDisabled = submitting || wardsUnavailable || Boolean(idError);

  useEffect(() => {
    saveDraft(draftKey, form, clientRequestId);
    if (onDraftStatusChange) {
      onDraftStatusChange(hasFormContent(form));
    }
  }, [draftKey, form, clientRequestId, onDraftStatusChange]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setDraft((prev) => ({
      ...prev,
      form: { ...prev.form, [name]: value },
    }));
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
    if (submitError) setSubmitError("");
  };

  const handleDiscardDraft = () => {
    clearDraft(draftKey);
    setDraft(emptyDraft());
    setFieldErrors({});
    setSubmitError("");
    if (onDraftStatusChange) {
      onDraftStatusChange(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmittingRef.current || wardsUnavailable || idError) return;

    const errors = validateForm(form, wards);
    setFieldErrors(errors);
    setSubmitError("");
    if (Object.keys(errors).length > 0) {
      return;
    }

    isSubmittingRef.current = true;
    setSubmitting(true);
    try {
      const created = await apiRequest("/api/grievances", {
        method: "POST",
        token,
        body: {
          citizen_name: form.citizen_name.trim(),
          mobile: form.mobile.trim(),
          ward_id: Number(form.ward_id),
          issue_category: form.issue_category,
          sentiment: form.sentiment,
          notes: form.notes.trim(),
          client_request_id: clientRequestId,
        },
      });

      clearDraft(draftKey);
      if (onDraftStatusChange) {
        onDraftStatusChange(false);
      }
      onCreated(created);
    } catch (err) {
      if (err.status === 401) {
        // AuthContext clears session and redirects to /login automatically.
        return;
      }
      if (err.status === 409) {
        setSubmitError(
          "This request has already been submitted (duplicate Request ID). The list has been refreshed so you can confirm whether it already exists. Click Discard Draft below to start a new grievance with a fresh Request ID."
        );
        if (onConflict) onConflict();
      } else if (err.status === 400 || err.status === 403 || err.status === 404) {
        setSubmitError(err.message);
      } else {
        setSubmitError(
          `${err.message || "Network error occurred."} Your draft and request ID are saved locally so you can safely retry.`
        );
      }
    } finally {
      isSubmittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal d-block modal-overlay"
      tabIndex="-1"
      role="dialog"
      aria-modal="true"
      aria-labelledby="addGrievanceModalTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose();
        }
      }}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable my-2 my-sm-3">
        <div className="modal-content">
          <div className="modal-header py-2 px-3 border-bottom" style={{ backgroundColor: "#f8fafc" }}>
            <h2 className="modal-title h6 fw-bold mb-0" id="addGrievanceModalTitle">
              Add Grievance
            </h2>
            <button
              type="button"
              className="btn-close"
              aria-label="Close"
              onClick={onClose}
              disabled={submitting}
            />
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="modal-body p-3">
              {idError && (
                <div className="alert alert-danger py-2 small" role="alert">
                  {idError}
                </div>
              )}

              {wardsUnavailable && (
                <div className="alert alert-warning py-2 small" role="alert">
                  {wardsError ||
                    "Ward options are unavailable right now. New grievances cannot be submitted until wards finish loading."}
                </div>
              )}

              {draftRestored && (
                <div className="alert alert-info py-2 small" role="status">
                  Saved draft restored from this device.
                </div>
              )}

              {submitError && (
                <div className="alert alert-danger py-2 small" role="alert">
                  {submitError}
                </div>
              )}

              <div className="row g-3">
                <div className="col-12 col-md-6">
                  <label htmlFor="citizen_name" className="form-label fw-medium">
                    Citizen Name *
                  </label>
                  <input
                    id="citizen_name"
                    name="citizen_name"
                    type="text"
                    maxLength={120}
                    className={`form-control ${
                      fieldErrors.citizen_name ? "is-invalid" : ""
                    }`}
                    value={form.citizen_name}
                    onChange={handleChange}
                    disabled={submitting}
                    placeholder="Enter citizen name"
                  />
                  {fieldErrors.citizen_name && (
                    <div className="invalid-feedback">
                      {fieldErrors.citizen_name}
                    </div>
                  )}
                </div>

                <div className="col-12 col-md-6">
                  <label htmlFor="mobile" className="form-label fw-medium">
                    Mobile Number (10 digits) *
                  </label>
                  <input
                    id="mobile"
                    name="mobile"
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    className={`form-control ${
                      fieldErrors.mobile ? "is-invalid" : ""
                    }`}
                    value={form.mobile}
                    onChange={handleChange}
                    disabled={submitting}
                    placeholder="e.g. 9000000199"
                  />
                  {fieldErrors.mobile && (
                    <div className="invalid-feedback">{fieldErrors.mobile}</div>
                  )}
                </div>

                <div className="col-12 col-md-4">
                  <label htmlFor="ward_id" className="form-label fw-medium">
                    Ward *
                  </label>
                  <select
                    id="ward_id"
                    name="ward_id"
                    className={`form-select ${
                      fieldErrors.ward_id ? "is-invalid" : ""
                    }`}
                    value={form.ward_id}
                    onChange={handleChange}
                    disabled={submitting}
                  >
                    <option value="">Select ward</option>
                    {wards.map((ward) => (
                      <option key={ward.id} value={String(ward.id)}>
                        {ward.name}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.ward_id && (
                    <div className="invalid-feedback">{fieldErrors.ward_id}</div>
                  )}
                </div>

                <div className="col-12 col-md-4">
                  <label
                    htmlFor="issue_category"
                    className="form-label fw-medium"
                  >
                    Issue Category *
                  </label>
                  <select
                    id="issue_category"
                    name="issue_category"
                    className={`form-select ${
                      fieldErrors.issue_category ? "is-invalid" : ""
                    }`}
                    value={form.issue_category}
                    onChange={handleChange}
                    disabled={submitting}
                  >
                    <option value="">Select category</option>
                    {ISSUE_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.issue_category && (
                    <div className="invalid-feedback">
                      {fieldErrors.issue_category}
                    </div>
                  )}
                </div>

                <div className="col-12 col-md-4">
                  <label htmlFor="sentiment" className="form-label fw-medium">
                    Sentiment *
                  </label>
                  <select
                    id="sentiment"
                    name="sentiment"
                    className={`form-select ${
                      fieldErrors.sentiment ? "is-invalid" : ""
                    }`}
                    value={form.sentiment}
                    onChange={handleChange}
                    disabled={submitting}
                  >
                    <option value="">Select sentiment</option>
                    {SENTIMENTS.map((sentiment) => (
                      <option key={sentiment} value={sentiment}>
                        {sentiment}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.sentiment && (
                    <div className="invalid-feedback">
                      {fieldErrors.sentiment}
                    </div>
                  )}
                </div>

                <div className="col-12">
                  <label htmlFor="notes" className="form-label fw-medium">
                    Notes *
                  </label>
                  <textarea
                    id="notes"
                    name="notes"
                    rows={3}
                    className={`form-control ${
                      fieldErrors.notes ? "is-invalid" : ""
                    }`}
                    value={form.notes}
                    onChange={handleChange}
                    disabled={submitting}
                    placeholder="Describe the citizen grievance..."
                  />
                  {fieldErrors.notes && (
                    <div className="invalid-feedback">{fieldErrors.notes}</div>
                  )}
                </div>
              </div>

              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3 pt-2 border-top small text-muted">
                <span>Initial status is automatically set to Pending.</span>
                <span>Request ID: {clientRequestId}</span>
              </div>
              <div className="small text-muted mt-1">
                Incomplete drafts are saved locally on this device only and
                cleared on submit, discard, or logout.
              </div>
            </div>

            <div className="modal-footer flex-wrap justify-content-between gap-2 py-2 px-3" style={{ backgroundColor: "#f8fafc" }}>
              <button
                type="button"
                className="btn btn-outline-danger btn-sm"
                onClick={handleDiscardDraft}
                disabled={submitting}
              >
                Discard Draft
              </button>

              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={onClose}
                  disabled={submitting}
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="btn btn-navy"
                  disabled={submitDisabled}
                >
                  {submitting ? "Submitting..." : "Submit Grievance"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
