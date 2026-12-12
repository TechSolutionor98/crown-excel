import Link from "next/link";
import { getDb } from "@/lib/mongodb";
import { EINVOICE_COLLECTION, formatDubaiTime, getReviewRows, STEPS } from "@/lib/einvoice";
import {
  REGISTRATION_HEADERS, REGISTRATION_SORT, normalizeRegistrationPageSize, normalizeRegistrationSearch,
  registrationCsvRow, registrationFilter, registrationPageHref,
} from "@/lib/einvoiceRegistrations";
import { hasEinvoiceAdminAccess } from "@/lib/adminSession";
import { ArrowUpRight, Download, FileText, Inbox } from "lucide-react";
import RegistrationToolbar from "./RegistrationToolbar";
import ViewRegistration from "./ViewRegistration";
import styles from "./registrations.module.css";

export const metadata = { title: "E-invoice Form" };
export const dynamic = "force-dynamic";
const HEADERS = [...REGISTRATION_HEADERS, "Action"];

function downloadDetailsHref(reference, submittedAt, sections) {
  const rows = [
    ["Section", "Field", "Value"],
    ["Registration", "Reference", reference],
    ["Registration", "Submitted at", submittedAt],
    ...sections.flatMap(({ title, fields }) => fields.map(({ label, value }) => [title, label, value])),
  ];
  const csv = rows.map(registrationCsvRow).join("\r\n");
  return "data:text/csv;charset=utf-8," + encodeURIComponent("\uFEFF" + csv);
}

function SubmissionDetails({ submission, submittedAt }) {
  const sections = STEPS.map(({ title }, index) => ({
    title: index === 4 ? "Person completing this form" : title,
    fields: getReviewRows(submission, index),
  }));
  const file = submission.certificate;
  const attachmentUrl = `/api/admin/einvoice/${submission._id}/certificate`;

  return (
    <ViewRegistration reference={submission._id} company={submission.entityName} submittedAt={submittedAt}
      detailsHref={downloadDetailsHref(submission._id, submittedAt, sections)}>
      <dl className={styles.reference}><dt>Reference</dt><dd>{submission._id}</dd></dl>
      <section className={styles.attachments}>
        <h3>Attachments</h3>
        {file ? (
          <div className={styles.attachment}>
            <span className={styles.fileIcon}><FileText size={20} aria-hidden="true" /></span>
            <div className={styles.fileInfo}>
              <p>Company registration certificate</p>
              <span>{file.name}</span>
            </div>
            <div className={styles.fileActions}>
              <a className={styles.secondaryButton} href={attachmentUrl + "?view=inline"} target="_blank" rel="noopener noreferrer">
                Open in new tab <ArrowUpRight size={15} aria-hidden="true" />
              </a>
              <a className={styles.secondaryButton} href={attachmentUrl} download>
                <Download size={15} aria-hidden="true" /> Download file
              </a>
            </div>
          </div>
        ) : <p className={styles.emptyAttachment}>No files attached.</p>}
      </section>
      {sections.map(({ title, fields }) => (
        <section key={title} className={styles.detailsSection}>
          <h3>{title}</h3>
          <dl>
            {fields.filter(({ key }) => key !== "certificate").map(({ key, label, value }) => (
              <div key={key}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
        </section>
      ))}
    </ViewRegistration>
  );
}

function RegistrationsTable({ submissions, page, pageSize, query, total }) {
  const offset = (page - 1) * pageSize;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <>
      <div className={styles.tableViewport}
        role="region" aria-label="E-invoice registrations table" tabIndex={0}>
        <table className="admin-sticky-actions w-full border-collapse text-left text-sm whitespace-nowrap">
          <thead className="sticky top-0 z-10 text-xs tracking-wider text-white uppercase">
            <tr className="bg-[#084032]">
              {HEADERS.map(label => (
                <th key={label} scope="col" className={`px-4 py-3.5 font-semibold ${label === "Action" ? "text-center" : ""}`}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {submissions.map((submission, index) => {
              const submittedAt = formatDubaiTime(submission.createdAt);
              return (
                <tr key={submission._id} className="text-gray-600 transition-colors hover:bg-[#e6f9f0]">
                  <td className="px-4 py-3.5 font-semibold text-[#084032]">{offset + index + 1}</td>
                  <th scope="row" className="max-w-52 px-4 py-3.5 font-medium whitespace-normal break-words text-gray-900">{submission.entityName}</th>
                  <td className="px-4 py-3.5">{submission.fullName}</td>
                  <td className="px-4 py-3.5">{submission.email}</td>
                  <td className="px-4 py-3.5 font-mono text-xs">{submission.mobile}</td>
                  <td className="px-4 py-3.5">{submission.countryName || submission.country}</td>
                  <td className="px-4 py-3.5">
                    <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-800">{submission.relationship}</span>
                  </td>
                  <td className="px-4 py-3.5 text-xs">{submittedAt}</td>
                  <td className="px-4 py-3.5 text-center">
                    <SubmissionDetails submission={submission} submittedAt={submittedAt} />
                  </td>
                </tr>
              );
            })}
            {!submissions.length && (
              <tr>
                <td colSpan={HEADERS.length} className={styles.emptyCell}>
                  <div className={styles.emptyMessage}>
                    <Inbox size={22} aria-hidden="true" />
                    <span>{query ? "No matching registrations" : "No registrations yet"}</span>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-gray-600">
          {total > 0 ? `Showing ${offset + 1}–${offset + submissions.length} of ${total}` : "Showing 0 registrations"}
        </p>
        {totalPages > 1 && (
          <nav className="flex items-center gap-2" aria-label="Registration pages">
            {page > 1 && <Link scroll={false} className="rounded-lg border border-gray-200 px-4 py-2 font-medium hover:bg-[#e6f9f0]" href={registrationPageHref(query, pageSize, page - 1)}>Previous</Link>}
            <span className="px-2 font-semibold text-[#084032]">{page} / {totalPages}</span>
            {page < totalPages && <Link scroll={false} className="rounded-lg border border-gray-200 px-4 py-2 font-medium hover:bg-[#e6f9f0]" href={registrationPageHref(query, pageSize, page + 1)}>Next</Link>}
          </nav>
        )}
      </div>
    </>
  );
}

export default async function AdminEinvoicePage({ searchParams }) {
  const params = (await searchParams) ?? {};
  const query = normalizeRegistrationSearch(params.q);
  const pageSize = normalizeRegistrationPageSize(params.pageSize);
  let submissions = [];
  let total = 0;
  let page = 1;
  let authorized = false;
  let error;
  try {
    authorized = await hasEinvoiceAdminAccess();
    if (authorized) {
      const requested = Number(params.page);
      const filter = registrationFilter(query);
      const collection = (await getDb()).collection(EINVOICE_COLLECTION);
      total = await collection.countDocuments(filter);
      const lastPage = Math.max(1, Math.ceil(total / pageSize));
      if (Number.isSafeInteger(requested)) page = Math.max(1, Math.min(requested, lastPage));
      submissions = await collection.find(filter, { projection: { "certificate.data": 0 } })
        .sort(REGISTRATION_SORT).skip((page - 1) * pageSize).limit(pageSize).toArray();
    }
  } catch (err) {
    console.error("Failed to load e-invoice registrations", err.name);
    error = "Registrations are temporarily unavailable. Refresh to try again.";
  }

  if (!authorized && !error) {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-bold text-[#084032]">E-invoice Form</h1>
        <p>An active admin session is required to view registrations.</p>
        <Link className="font-medium text-[#084032] underline" href="/admin/login">Sign in as an admin</Link>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-[#084032] sm:text-3xl">E-invoice Form</h1>
        {!error && <p className="mt-1 text-sm text-gray-600">{total} {total === 1 ? "registration" : "registrations"}</p>}
      </header>
      <div className="w-full min-w-0 rounded-xl bg-white p-4 shadow-md sm:p-6">
        <RegistrationToolbar query={query} pageSize={pageSize} canExport={!error && total > 0} />
        {error
          ? <p role="alert" className="rounded-lg bg-red-50 p-4 text-red-800">{error}</p>
          : <RegistrationsTable submissions={submissions} page={page} pageSize={pageSize} query={query} total={total} />}
      </div>
    </div>
  );
}
