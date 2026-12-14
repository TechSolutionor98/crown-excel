"use client";

import { useRef, useState } from "react";
import { CheckCircle, Upload, X } from "lucide-react";
import {
  MAX_CLIENT_SUBMISSION_SIZE, CLIENT_DOCUMENT_ACCEPT, CLIENT_DOCUMENT_FIELDS,
  CREDIT_SECTIONS, documentRequired, readCompanyInfo, validateClientDocuments,
} from "@/lib/clientDocumentSubmissions";
import styles from "./client-document-submission.module.css";

function UploadField({ document, files = [], error, onChoose }) {
  const hasFiles = files.length > 0;
  const hintId = `${document.key}-hint`;
  const errorId = error ? `${document.key}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ");

  return (
    <div className={styles.uploadField}>
      <span className={styles.uploadFieldHeading}>{document.label}<span className={document.required ? styles.requiredBadge : styles.optionalBadge}>{document.required ? "Required" : "Optional"}</span></span>
      <label className={styles.uploadBox} data-invalid={Boolean(error)} htmlFor={document.key}>
        <input
          className={styles.fileInput}
          id={document.key}
          name={document.key}
          type="file"
          accept={CLIENT_DOCUMENT_ACCEPT}
          aria-label={document.label}
          required={document.required}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={event => {
            const chosen = Array.from(event.currentTarget.files);
            if (chosen.length) onChoose(document, chosen);
          }}
        />
        <span className={styles.uploadIcon} aria-hidden="true">
          {hasFiles ? <CheckCircle size={20} /> : <Upload size={20} />}
        </span>
        <span className={styles.uploadCopy}>
          {hasFiles ? files.map((file, index) => (
            <span className={styles.uploadTitle} key={index} title={file.name}>{file.name}</span>
          )) : <span className={styles.uploadTitle}>Choose a file</span>}
          <span className={styles.uploadHint} id={hintId}>{document.hint || "PDF, JPG, JPEG or PNG · Up to 5 MB"}</span>
        </span>
        <span className={styles.chooseLabel}>{hasFiles ? "Replace" : "Browse"}</span>
      </label>
      {(hasFiles || (error && !document.required)) && <button type="button" className="mt-1 inline-flex cursor-pointer items-center gap-1 text-xs underline"
        aria-label={`Remove ${document.label}`} onClick={event => {
          event.currentTarget.form.elements.namedItem(document.key).value = "";
          onChoose(document, []);
        }}><X size={14} /> Remove</button>}
      {error && <span className={styles.fieldError} id={errorId} role="alert">{error}</span>}
    </div>
  );
}

export default function ClientSubmissionForm() {
  const [partnerName, setPartnerName] = useState("");
  const [documents, setDocuments] = useState({});
  const [errors, setErrors] = useState({});
  const [checking, setChecking] = useState(0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [notice, setNotice] = useState(null);
  const [reference, setReference] = useState("");
  const submissionInFlight = useRef(false);
  const submissionId = useRef("");

  const selections = useRef({});
  const selectedFiles = Object.values(documents).flat();
  const total = selectedFiles.reduce((sum, file) => sum + file.size, 0);
  const oversized = total > MAX_CLIENT_SUBMISSION_SIZE;

  async function changeDocument(field, files) {
    const { key } = field;
    selections.current[key] = files;
    setChecking(count => count + 1);
    const error = files.length ? await validateClientDocuments(files, field) : "";
    setChecking(count => count - 1);
    if (selections.current[key] !== files) return;
    setDocuments(current => ({ ...current, [key]: error ? [] : files }));
    setErrors(current => ({ ...current, [key]: error }));
    setNotice(null);
  }

  function showErrors(form, nextErrors) {
    setErrors(nextErrors);
    setNotice({ type: "error", text: "Check the highlighted fields and try again." });
    requestAnimationFrame(() => {
      const first = form.querySelector('[aria-invalid="true"]');
      if (first?.closest("details")) first.closest("details").open = true;
      first?.focus({ preventScroll: true });
      first?.scrollIntoView({ block: "center" });
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (submissionInFlight.current || checking || oversized) return;
    const { company, errors: nextErrors } = readCompanyInfo(new FormData(form));
    for (const field of CLIENT_DOCUMENT_FIELDS) {
      const { key } = field;
      if (errors[key]) nextErrors[key] = errors[key];
      else if (documentRequired(field, company) && !documents[key]?.length) nextErrors[key] = "Choose this required document.";
    }
    if (Object.keys(nextErrors).length) return showErrors(form, nextErrors);

    submissionInFlight.current = true;
    setBusy(true);
    setProgress(0);
    setNotice(null);

    try {
      if (!submissionId.current) submissionId.current = crypto.randomUUID();
      const payload = new FormData();
      for (const [key, value] of Object.entries(company)) payload.set(key, value);
      for (const [key, files] of Object.entries(documents)) {
        for (const file of files) payload.append(key, file);
      }

      const result = await new Promise((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open("POST", "/api/client-document-submissions");
        request.setRequestHeader("Idempotency-Key", submissionId.current);
        request.responseType = "json";
        request.timeout = 5 * 60 * 1000;
        request.upload.addEventListener("progress", event => {
          if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100));
        });
        request.addEventListener("load", () => {
          const response = request.response || {};
          if (request.status === 413) response.message ||= "Your upload is too large. Reduce the file sizes and retry.";
          if (request.status >= 200 && request.status < 300) resolve(response);
          else reject(Object.assign(new Error(response.message || "Your application could not be submitted."), { response }));
        });
        request.addEventListener("error", () => reject(new Error("We could not connect. Check your connection and try again.")));
        request.addEventListener("timeout", () => reject(new Error("The upload took too long. Check your connection and try again.")));
        request.addEventListener("abort", () => reject(new Error("The upload was interrupted. Try again.")));
        request.send(payload);
      });

      if (!result.reference) throw new Error("We could not confirm your submission. Please try again.");
      setReference(result.reference);
      setDocuments({});
      selections.current = {};
      requestAnimationFrame(() => document.getElementById("submission-success")?.focus());
    } catch (error) {
      if (error.response?.errors) return showErrors(form, error.response.errors);
      setNotice({ type: "error", text: error.message || "Your application could not be submitted. Please try again." });
      setProgress(null);
    } finally {
      submissionInFlight.current = false;
      setBusy(false);
    }
  }

  if (reference) {
    return (
      <section className={styles.successCard} aria-labelledby="submission-success" role="status" tabIndex={-1}>
        <span className={styles.successMark} aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none"><path d="m6 12 4 4L18 8" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
        <p className={styles.kicker}>Credit application received</p>
        <h2 id="submission-success" tabIndex={-1}>Thank you for your submission</h2>
        <p>Keep this reference for your records.</p>
        <div className={styles.referenceBox}><span>Submission reference</span><strong>{reference}</strong></div>
      </section>
    );
  }

  function renderField(field) {
    const { key, label, type, required, options, wide, ...attributes } = field;
    if (type === "file") {
      const isRequired = documentRequired(field, { partnerName });
      return <UploadField key={key} document={{ ...field, required: isRequired }} files={documents[key]}
        error={errors[key]} onChoose={changeDocument} />;
    }

    const props = {
      id: key, name: key, required, className: styles.control,
      "aria-invalid": Boolean(errors[key]),
      "aria-describedby": errors[key] ? key + "-error" : undefined,
      onChange(event) {
        if (key === "partnerName") {
          setPartnerName(event.target.value.trim());
          if (!event.target.value.trim() && !documents.partnerPassport?.length && !selections.current.partnerPassport?.length) {
            setErrors(current => ({ ...current, partnerPassport: "" }));
          }
        }
        if (errors[key]) setErrors(current => ({ ...current, [key]: "" }));
        setNotice(null);
      },
    };
    return (
      <div key={key} className={wide ? styles.wide : undefined}>
        <label className={styles.uploadFieldHeading} htmlFor={key}>
          {label}{required && <span aria-hidden="true" className={styles.star}>*</span>}
        </label>
        {options ? (
          <select {...props} defaultValue="">
            <option value="">Select a business type</option>
            {options.map(option => <option key={option}>{option}</option>)}
          </select>
        ) : <input type={type} {...attributes} {...props} />}
        {errors[key] && <span className={styles.fieldError} id={key + "-error"} role="alert">{errors[key]}</span>}
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate aria-busy={busy} method="post">
      <fieldset disabled={busy} className="min-w-0">
        {CREDIT_SECTIONS.map(section => {
          if (section.reference && section.reference !== 1) return null;
          return (
            <section className={styles.section} key={section.key} aria-labelledby={section.key + "-heading"}>
              <h2 className={styles.sectionHeading} id={section.key + "-heading"}>
                {section.reference ? "Business References" : section.title}
              </h2>
              {section.description && <p className={styles.description}>{section.description}</p>}
              {section.reference ? (
                <>
                  <p className={styles.description}>Provide up to four business references.</p>
                  {CREDIT_SECTIONS.filter(item => item.reference).map(item => (
                    <details key={item.key} className={styles.referenceFields}>
                      <summary>{item.title}</summary>
                      <div className={styles.fieldGrid}>{item.fields.map(renderField)}</div>
                    </details>
                  ))}
                </>
              ) : <div className={styles.fieldGrid}>{section.fields.map(renderField)}</div>}
            </section>
          );
        })}
        <section className={`${styles.section} ${styles.submitSection}`} aria-label="Review and submit">
          <p className="mb-3 text-sm" role={oversized ? "alert" : "status"}>
            Selected files ({selectedFiles.length}) · {(total / 1048576).toFixed(2)} / 14 MB
            {oversized && " · Replace or remove files to stay within 14 MB."}
          </p>
          {notice && <p className={styles.notice + " " + styles.noticeError} role="alert">{notice.text}</p>}
          {busy && progress !== null && (
            <div className={styles.progressRegion} role="status" aria-live="polite">
              <div className={styles.progressLabel}><span>Uploading your documents</span><span>{progress}%</span></div>
              <progress className={styles.progressBar} value={progress} max="100" aria-label={`Upload ${progress}% complete`} />
            </div>
          )}

          <div className={styles.submitRow}>
            <span className={styles.privacyNote}><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M6 8V6a4 4 0 0 1 8 0v2m-9 0h10a1.5 1.5 0 0 1 1.5 1.5v7A1.5 1.5 0 0 1 15 18H5a1.5 1.5 0 0 1-1.5-1.5v-7A1.5 1.5 0 0 1 5 8Zm5 4v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>Private and securely handled</span>
            <button className={styles.submitButton} type="submit" disabled={busy || checking > 0 || oversized}>
              {busy ? <><span className={styles.spinner} aria-hidden="true" />Uploading documents…</> : "Submit Credit Application"}
            </button>
          </div>
        </section>
      </fieldset>
    </form>
  );
}
