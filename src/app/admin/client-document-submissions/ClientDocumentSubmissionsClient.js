"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Search, X } from "lucide-react";
import {
  CREDIT_SECTIONS, LEGACY_DOCUMENT_FIELDS, LEGACY_PERSON_DOCUMENTS, CLIENT_DOCUMENT_PAGE_SIZES, CLIENT_DOCUMENT_STATUSES,
  clientSubmissionPageHref, formatClientSubmissionDate, normalizeClientSubmissionPageSize,
  normalizeClientSubmissionSearch,
} from "@/lib/clientDocumentSubmissions";
import SubmissionAttachment from "../components/SubmissionAttachment";
import styles from "./client-document-submissions.module.css";

const statusClass = {
  Pending: styles.statusPending,
  "Under Review": styles.statusReview,
  Approved: styles.statusApproved,
  Rejected: styles.statusRejected,
};

function StatusBadge({ status }) {
  return <span className={`${styles.status} ${statusClass[status] || styles.statusPending}`}>{status || "Pending"}</span>;
}

function Stats({ counts }) {
  const cards = [
    ["Total submissions", Object.values(counts).reduce((sum, value) => sum + value, 0)],
    ["Pending", counts.Pending || 0],
    ["Approved", counts.Approved || 0],
    ["Rejected", counts.Rejected || 0],
  ];
  return <div className={styles.stats}>{cards.map(([label, value]) => <div className={styles.stat} key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>;
}

function DocumentRow({ submission, field }) {
  const keys = [field.key, field.secondKey].filter(key => key && submission.documents?.[key]);
  if (!keys.length) return <SubmissionAttachment label={field.label} />;

  return keys.map((key, index) => (
    <SubmissionAttachment
      key={key}
      label={keys.length > 1 ? `${field.label} ${index + 1}` : field.label}
      file={submission.documents[key]}
      href={`/api/admin/client-document-submissions/${submission._id}?document=${encodeURIComponent(key)}`}
    />
  ));
}

function CreditApplication({ submission, sections }) {
  const company = submission.company || {};
  return sections.map(section => {
    const fields = section.fields.filter(field => field.type !== "file");
    return (
      <section key={section.key} id={"credit-" + section.key} className={styles.detailSection} tabIndex={-1}>
        <h3>{section.title}</h3>
        {section.key === "undertaking" && submission.undertaking && <p className="mt-2 text-sm">{submission.undertaking}</p>}
        {fields.length > 0 && (
          <dl className={styles.detailGrid}>
            {fields.map(({ key, label }) => (
              <div key={key}><dt>{label}</dt><dd>{company[key] ?? "Not provided"}</dd></div>
            ))}
          </dl>
        )}
        {section.fields.filter(field => field.type === "file").map(field => (
          <DocumentRow key={field.key} field={field} submission={submission} />
        ))}
      </section>
    );
  });
}

function SubmissionModal({ initial, onClose, onUpdated, canEdit }) {
  const [details, setDetails] = useState(null);
  const submission = details ?? initial;
  const [status, setStatus] = useState(initial.status || "Pending");
  const [remarks, setRemarks] = useState(initial.adminRemarks || "");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/client-document-submissions/${initial._id}`, { cache: "no-store" })
      .then(response => response.ok ? response.json() : response.json().then(result => Promise.reject(new Error(result.message))))
      .then(result => {
        if (!active) return;
        if (!result.submission) throw new Error("The submission could not be loaded.");
        setDetails(result.submission);
        setStatus(result.submission.status || "Pending");
        setRemarks(result.submission.adminRemarks || "");
      })
      .catch(error => { if (active) setMessage(error.message || "The submission could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [initial._id]);

  useEffect(() => {
    function closeOnEscape(event) { if (event.key === "Escape") onClose(); }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  async function save() {
    if (!details || saving) return;
    setSaving(true); setMessage("");
    try {
      const response = await fetch("/api/admin/client-document-submissions", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: initial._id, status, adminRemarks: remarks, updatedAt: details.updatedAt }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "The submission could not be updated.");
      setDetails(current => ({ ...current, ...result }));
      setRemarks(result.adminRemarks);
      setStatus(result.status);
      onUpdated({ ...initial, status: result.status, adminRemarks: result.adminRemarks });
      setMessage("Changes saved.");
    } catch (error) { setMessage(error.message); }
    finally { setSaving(false); }
  }

  const company = submission.company || {};
  const isCredit = Boolean(details && (details.undertaking || company.creditLimit != null || company.turnover != null));
  const sections = isCredit ? CREDIT_SECTIONS.filter(section =>
    !section.reference || section.fields.some(({ key }) => company[key] != null)
  ) : [];
  function jumpToSection(event) {
    const target = document.getElementById(event.target.value);
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start" });
    event.target.value = "";
  }
  const sponsor = submission.sponsor || {};
  const signatory = submission.authorizedSignatory || {};
  const legacyFields = LEGACY_PERSON_DOCUMENTS.filter(field => submission.documents?.[field.key]);
  const requiredFields = LEGACY_DOCUMENT_FIELDS.filter(field => field.required &&
    (!legacyFields.length || submission.documents?.[field.key]));
  const renderDocument = field => <DocumentRow key={field.key} field={field} submission={submission} />;
  return (
    <div className={styles.modalBackdrop} role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="submission-modal-title">
        <header className={styles.modalHeader}>
          <div>
            <span className={styles.modalKicker}>{isCredit ? "Credit application" : "Submission details"}</span>
            <h2 id="submission-modal-title">{company.companyName || "Client submission"}</h2>
            <p>{submission.reference} · Submitted {formatClientSubmissionDate(submission.createdAt)}</p>
          </div>
          {isCredit && (
            <select className={styles.sectionMenu} aria-label="Go to application section" defaultValue="" onChange={jumpToSection}>
              <option value="">Go to section</option>
              {sections.map(section => <option key={section.key} value={"credit-" + section.key}>{section.title}</option>)}
              <option value="credit-status">Submission status</option>
            </select>
          )}
          <button className={styles.closeButton} type="button" onClick={onClose} aria-label="Close submission details"><X size={20} aria-hidden="true" /></button>
        </header>
        <div className={styles.modalBody}>
          {loading && <p className={styles.loading}><LoaderCircle size={18} className={styles.spin} aria-hidden="true" /> Loading full submission…</p>}
          {isCredit && <CreditApplication submission={details} sections={sections} />}
          {details?.company && !isCredit && <section className={styles.detailSection}><h3>Company Information</h3><dl className={styles.detailGrid}>
            <div><dt>Email Address</dt><dd>{company.companyEmail || "—"}</dd></div>
            <div><dt>Contact Number</dt><dd>{company.contactNumber || "Not provided"}</dd></div>
            {company.tradeLicenseNumber && <div><dt>Trade license number</dt><dd>{company.tradeLicenseNumber}</dd></div>}
            {company.tradeLicenseExpiryDate && <div><dt>License expiry date</dt><dd>{company.tradeLicenseExpiryDate}</dd></div>}
            {company.companyAddress && <div className={styles.detailWide}><dt>Company address</dt><dd>{company.companyAddress}</dd></div>}
            {sponsor.fullName && <div><dt>Sponsor</dt><dd>{sponsor.fullName}</dd></div>}
            {signatory.fullName && <div><dt>Authorized signatory</dt><dd>{signatory.fullName}</dd></div>}
          </dl></section>}
          {details && !isCredit && <>
            <section className={styles.detailSection}>
              <h3>Required documents</h3>
              {requiredFields.map(renderDocument)}
              {legacyFields.map(renderDocument)}
            </section>
            <section className={styles.detailSection}>
              <h3>Optional documents</h3>
              {LEGACY_DOCUMENT_FIELDS.filter(field => !field.required).map(renderDocument)}
            </section>
          </>}
          <section id="credit-status" className={styles.detailSection} tabIndex={-1}>
            <h3>Submission status</h3>
            <fieldset className={styles.updateGrid} disabled={!canEdit || !details || saving}>
              <label>Status<select value={status} onChange={event => { setStatus(event.target.value); setMessage(""); }}>
                {CLIENT_DOCUMENT_STATUSES.map(value => <option key={value}>{value}</option>)}
              </select></label>
              <label>Admin remarks<textarea value={remarks} maxLength={2000} rows={3}
                onChange={event => { setRemarks(event.target.value); setMessage(""); }}
                placeholder="Add an internal note for this submission" /></label>
            </fieldset>
            <p className={styles.updatedAt}>Last updated {formatClientSubmissionDate(submission.updatedAt)}</p>
          </section>
        </div>
        <footer className={styles.modalFooter}>
          {message && <p className="mr-auto self-center text-sm" role="status">{message}</p>}
          <button type="button" className={styles.secondaryButton} onClick={onClose}>Close</button>
          {canEdit && <button type="button" className={styles.primaryButton} disabled={saving || !details} onClick={save}>
            {saving ? <><LoaderCircle size={15} className={styles.spin} /> Saving…</> : "Save changes"}
          </button>}
        </footer>
      </section>
    </div>
  );
}

export default function ClientDocumentSubmissionsClient({ submissions: allRows, counts, query, status, pageSize, total, page, totalPages, error, canEdit = false }) {
  const router = useRouter();
  const [search, setSearch] = useState(query);
  const [selected, setSelected] = useState(null);
  const [isNavigating, startNavigation] = useTransition();
  const pageHref = nextPage => clientSubmissionPageHref(query, status, pageSize, nextPage);

  function navigate(href) { startNavigation(() => router.push(href)); }
  function applySearch(event) { event.preventDefault(); navigate(clientSubmissionPageHref(normalizeClientSubmissionSearch(search), status, pageSize)); }
  function applyStatus(event) { navigate(clientSubmissionPageHref(query, event.target.value, pageSize)); }
  function applyPageSize(event) { navigate(clientSubmissionPageHref(query, status, normalizeClientSubmissionPageSize(event.target.value))); }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}><div><span className={styles.eyebrow}>Management</span><h1>Client Document Submissions</h1><p>Review credit applications, supporting documents and submission status.</p></div></header>
      <Stats counts={counts} />
      <div className={styles.card}>
        <div className={styles.toolbar}>
          <form className={styles.searchForm} onSubmit={applySearch}><label className={styles.searchBox}><Search size={17} aria-hidden="true" /><span className="sr-only">Search submissions</span><input value={search} maxLength={120} onChange={event => setSearch(event.target.value)} placeholder="Search company, email or reference" /></label><button type="submit" className={styles.toolbarButton} disabled={isNavigating}>Search</button></form>
          <div className={styles.filters}><label>Status<select value={status} onChange={applyStatus}><option value="">All statuses</option>{CLIENT_DOCUMENT_STATUSES.map(value => <option key={value}>{value}</option>)}</select></label><label>Rows<select value={pageSize} onChange={applyPageSize}>{CLIENT_DOCUMENT_PAGE_SIZES.map(value => <option key={value}>{value}</option>)}</select></label></div>
        </div>
        {isNavigating && <p className={styles.updating} role="status"><LoaderCircle size={16} className={styles.spin} aria-hidden="true" /> Updating results…</p>}
        {error ? <p className={styles.error} role="alert">{error}</p> : <>
          <div className={styles.tableViewport}>
            <table>
              <thead><tr>
                <th scope="col">Company / Reference</th>
                <th scope="col">Email / Telephone</th>
                <th scope="col">Credit requested (AED)</th>
                <th scope="col">Expected turnover (AED)</th>
                <th scope="col">Submission date</th>
                <th scope="col">Status</th>
                <th scope="col" className={styles.actionsHead}>Actions</th>
              </tr></thead>
              <tbody>
                {allRows.map(row => (
                  <tr key={row._id}>
                    <th scope="row">{row.company?.companyName}<span className={styles.reference}>{row.reference}</span></th>
                    <td className={styles.contact}>
                      <div>{row.company?.companyEmail || "—"}</div>
                      {row.company?.contactNumber && <div>{row.company.contactNumber}</div>}
                    </td>
                    <td className={styles.amount}>{row.company?.creditLimit ?? "—"}</td>
                    <td className={styles.amount}>{row.company?.turnover ?? "—"}</td>
                    <td>{formatClientSubmissionDate(row.createdAt)}</td>
                    <td><StatusBadge status={row.status} /></td>
                    <td className={styles.actionCell}><button type="button" onClick={() => setSelected(row)}>View Details</button></td>
                  </tr>
                ))}
                {!allRows.length && <tr><td className={styles.empty} colSpan={7}>{query || status ? "No matching submissions" : "No submissions yet"}</td></tr>}
              </tbody>
            </table>
          </div>
          <div className={styles.pagination}><span>{total ? `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total}` : "Showing 0 submissions"}</span><div><button type="button" disabled={page <= 1 || isNavigating} onClick={() => navigate(pageHref(page - 1))}>Previous</button><strong>{page} / {totalPages}</strong><button type="button" disabled={page >= totalPages || isNavigating} onClick={() => navigate(pageHref(page + 1))}>Next</button></div></div>
        </>}
      </div>
      {selected && <SubmissionModal initial={selected} canEdit={canEdit} onClose={() => setSelected(null)} onUpdated={updated => { setSelected(updated); router.refresh(); }} />}
    </div>
  );
}
