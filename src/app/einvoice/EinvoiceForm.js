"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowDown, ArrowLeft, ArrowRight, Building2, CalendarDays, Check, ChevronDown, CircleCheck,
  ClipboardCheck, FileText, Info, LockKeyhole, Network, Search, ShieldCheck, Upload, UsersRound, X,
} from "lucide-react";
import { ASP_PROVIDERS, ASP_REGISTER_URL } from "@/data/einvoiceProviders";
import {
  CERTIFICATE_ACCEPT, cleanEinvoiceFields, CONSENT_TEXT, COUNTRIES, formatDubaiTime, getReviewRows,
  PEPPOL_OPTIONS, RELATIONSHIPS, STEPS, TEXT_LIMITS, validateCertificate, validateEinvoice, YES_NO,
} from "@/lib/einvoice";
import heroArt from "../../../public/images/einvoice-hero.webp";
import styles from "./einvoice.module.css";

const STEP_ICONS = [UsersRound, Building2, FileText, Network, ClipboardCheck];
const STEPS_BEFORE_REVIEW = STEPS.length - 1;

function subscribeToClock(update) {
  const timer = window.setInterval(update, 1000);
  document.addEventListener("visibilitychange", update);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", update);
  };
}

function getCurrentSecond() {
  return Math.floor(Date.now() / 1000) * 1000;
}

function DubaiClock({ initialTime }) {
  const now = useSyncExternalStore(subscribeToClock, getCurrentSecond, () => Date.parse(initialTime));

  return (
    <div className={styles.timestamp}>
      <CalendarDays size={19} aria-hidden="true" />
      <div>
        <time dateTime={new Date(now).toISOString()}>{formatDubaiTime(now)}</time>
        <small>Live UAE time (GST, UTC+4)</small>
      </div>
    </div>
  );
}

function Field({ name, label, hint, error, optional = false, wide = false, children }) {
  return (
    <div className={wide ? styles.wide : undefined}>
      <label htmlFor={name} className={styles.label}>
        {label} {optional ? <span className={styles.optional}>(optional)</span> : <span className={styles.required}>*</span>}
      </label>
      {hint && <p id={name + "-hint"} className={styles.hint}>{hint}</p>}
      {children}
      <FieldError name={name} error={error} />
    </div>
  );
}

function FieldError({ name, error }) {
  return error ? <p id={name + "-error"} className={styles.fieldError}>{error}</p> : null;
}

function describedBy(name, hint, error) {
  return [hint && name + "-hint", error && name + "-error"].filter(Boolean).join(" ") || undefined;
}

function Choices({ name, label, options, value, onChange, error }) {
  return (
    <fieldset className={styles.choices} data-invalid={!!error} aria-describedby={describedBy(name, false, error)}>
      <legend className={styles.label}>{label} <span className={styles.required}>*</span></legend>
      <div className={styles.segments}>
        {options.map(option => (
          <label key={option}>
            <input
              type="radio" name={name} value={option} checked={value === option} required
              aria-describedby={describedBy(name, false, error)} onChange={() => onChange(name, option)}
            />
            <span>{option}</span>
          </label>
        ))}
      </div>
      <FieldError name={name} error={error} />
    </fieldset>
  );
}

function SearchSelect({ name, label, hint, placeholder, options, value, onChange, error }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const input = useRef(null);
  const filtered = options.filter(option => (option.label + " " + option.value).toLowerCase().includes(query.trim().toLowerCase()));
  const selected = options.find(option => option.value === value);
  const listId = name + "-list";
  const activeId = active >= 0 && filtered[active] ? listId + "-" + filtered[active].value : undefined;

  useEffect(() => {
    if (activeId && open) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId, open]);

  function choose(option) {
    onChange(name, option.value);
    setOpen(false);
  }

  return (
    <Field name={name} label={label} hint={hint} error={error}>
      <div className={styles.searchSelect}>
        <input
          ref={input} id={name} name={name} role="combobox" autoComplete="off"
          className={styles.control} value={open ? query : selected?.label ?? ""}
          placeholder={open && selected ? selected.label : placeholder}
          aria-autocomplete="list" aria-controls={listId} aria-expanded={open}
          aria-activedescendant={open ? activeId : undefined} aria-required="true"
          aria-invalid={!!error} aria-describedby={describedBy(name, hint, error)}
          onFocus={() => { setQuery(""); setActive(-1); setOpen(true); }}
          onBlur={() => setOpen(false)}
          onChange={event => { setQuery(event.target.value); setActive(0); setOpen(true); }}
          onKeyDown={event => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              if (!open) {
                setQuery("");
                setActive(event.key === "ArrowDown" ? 0 : options.length - 1);
                setOpen(true);
                return;
              }
              setOpen(true);
              const next = event.key === "ArrowDown" ? active + 1 : active - 1;
              setActive(Math.min(filtered.length - 1, Math.max(0, next)));
            } else if (open && (event.key === "Enter" || event.key === "Escape")) {
              event.preventDefault();
              if (event.key === "Escape") setOpen(false);
              else if (filtered[active]) choose(filtered[active]);
            }
          }}
        />
        <button type="button" className={styles.searchButton} tabIndex={-1} aria-label={open ? "Close options" : "Show options"}
          onMouseDown={event => event.preventDefault()}
          onClick={() => {
            if (open) setOpen(false);
            else { input.current.focus(); setQuery(""); setActive(-1); setOpen(true); }
          }}>
          <Search size={16} aria-hidden="true" />
        </button>
        <ul className={styles.options} id={listId} role="listbox" aria-label={label} hidden={!open}>
          {open && filtered.map((option, index) => (
            <li key={option.value} id={listId + "-" + option.value} role="option"
              aria-selected={option.value === value} data-active={index === active}
              onMouseDown={event => event.preventDefault()} onClick={() => choose(option)}>
              {option.label}
              {option.value === value && <Check size={14} aria-hidden="true" />}
            </li>
          ))}
          {filtered.length === 0 && <li role="presentation">No matching options.</li>}
        </ul>
      </div>
    </Field>
  );
}

function CertificateUpload({ certificate, error, onChange }) {
  const input = useRef(null);
  const [dragging, setDragging] = useState(false);
  return (
    <Field name="certificate" label="Company registration certificate" error={error}>
      <div className={styles.upload} data-dragging={dragging} data-invalid={!!error}
        onDragOver={event => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => {
          event.preventDefault();
          setDragging(false);
          if (event.dataTransfer.files[0]) onChange(event.dataTransfer.files[0]);
        }}>
        <label className={styles.uploadTarget}>
          <input ref={input} id="certificate" name="certificate" type="file" accept={CERTIFICATE_ACCEPT}
            aria-label="Company registration certificate" aria-required="true" aria-invalid={!!error}
            aria-describedby={describedBy("certificate", true, error)}
            onChange={event => { if (event.target.files[0]) onChange(event.target.files[0]); event.target.value = ""; }} />
          <span className={styles.uploadIcon}><Upload size={18} aria-hidden="true" /></span>
          <span>
            <strong>{certificate ? certificate.name : "Choose a file or drag it here"}</strong>
            <small id="certificate-hint">PDF, JPG or PNG, up to 5 MB</small>
          </span>
        </label>
        {certificate && (
          <button className={styles.remove} type="button" aria-label="Remove certificate"
            onClick={() => { onChange(null); input.current?.focus(); }}>
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>
    </Field>
  );
}

function Review({ fields, onEdit }) {
  return (
    <section className={styles.review} aria-labelledby="review-title">
      <h3 id="review-title">Review your details</h3>
      {STEPS.slice(0, STEPS_BEFORE_REVIEW).map(({ title }, index) => (
        <section key={title} className={styles.reviewGroup} aria-labelledby={"review-" + index}>
          <header>
            <h4 id={"review-" + index}>{title}</h4>
            <button type="button" onClick={() => onEdit(index)} aria-label={"Edit " + title}>Edit</button>
          </header>
          <dl>
            {getReviewRows(fields, index).map(({ key, label, value }) => (
              <div key={key}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
        </section>
      ))}
    </section>
  );
}

function Progress({ step, furthest, goTo }) {
  return (
    <aside className={styles.sidebar}>
      <nav className={styles.progress} aria-label="Registration progress">
        <div className={styles.progressTitle}><strong>Your progress</strong><span>{step + 1} of {STEPS.length}</span></div>
        <progress aria-label="Current step" value={step + 1} max={STEPS.length} />
        <ol>
          {STEPS.map(({ title, description }, index) => (
            <li key={title}>
              <button type="button" disabled={index > furthest} aria-current={step === index ? "step" : undefined}
                data-completed={index < furthest} onClick={() => goTo(index)}>
                <span className={styles.stepNumber}>{index < furthest && index !== step ? <Check size={14} aria-hidden="true" /> : index + 1}</span>
                <span className={styles.stepLabel}><strong>{title}</strong><small>{description}</small></span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <div className={styles.prep}>
        <FileText size={19} aria-hidden="true" />
        <div><strong>Before you begin</strong><p>Have your company registration certificate and tax details ready.</p></div>
      </div>
    </aside>
  );
}

export default function EinvoiceForm({ formId, formStartedAt }) {
  const [values, setValues] = useState({});
  const [certificate, setCertificate] = useState(null);
  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [editing, setEditing] = useState(false);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState("");
  const form = useRef(null);
  const heading = useRef(null);
  const submissionInFlight = useRef(false);
  const fields = cleanEinvoiceFields(values);
  const Icon = STEP_ICONS[step];

  function showStep(next, edit = false) {
    if (busy || next === step) return;
    setEditing(edit);
    setStep(next);
    setErrors({});
    setMessage("");
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "nearest" });
    });
  }

  function update(name, value) {
    setValues(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: undefined }));
  }

  function changeCertificate(file) {
    const error = file ? validateCertificate(file) : "";
    setCertificate(error ? null : file);
    setErrors(previous => ({ ...previous, certificate: error }));
  }

  function reportErrors(nextErrors, target = step) {
    if (target !== step) {
      setStep(target);
      setEditing(true);
    }
    setErrors(nextErrors);
    setMessage("Check the highlighted fields to continue.");
    requestAnimationFrame(() => form.current?.querySelector("[aria-invalid='true'], [data-invalid='true'] input")?.focus());
  }

  async function advance(event) {
    event.preventDefault();
    if (submissionInFlight.current) return;
    const currentErrors = validateEinvoice(fields, certificate, step);
    if (Object.keys(currentErrors).length) {
      reportErrors(currentErrors);
      return;
    }
    if (step < STEPS_BEFORE_REVIEW) {
      const next = editing ? STEPS_BEFORE_REVIEW : step + 1;
      setFurthest(Math.max(next, furthest));
      showStep(next);
      return;
    }
    for (let index = 0; index < STEPS_BEFORE_REVIEW; index++) {
      const previousErrors = validateEinvoice(fields, certificate, index);
      if (Object.keys(previousErrors).length) {
        reportErrors(previousErrors, index);
        return;
      }
    }

    submissionInFlight.current = true;
    setBusy(true);
    setMessage("");
    const body = new FormData();
    body.set("details", JSON.stringify({ ...fields, formId, formStartedAt }));
    body.set("certificate", certificate);
    try {
      const response = await fetch("/api/einvoice", { method: "POST", body });
      const result = await response.json().catch(() => ({}));
      if (response.ok && result.reference) {
        setReference(result.reference);
        requestAnimationFrame(() => heading.current?.focus());
      } else if (result.errors) {
        reportErrors(result.errors, result.step);
      } else {
        setMessage(result.message || "We couldn’t save your details. Please try again.");
      }
    } catch {
      setMessage("We couldn’t connect. Your answers are still here. Please try again.");
    } finally {
      submissionInFlight.current = false;
      setBusy(false);
    }
  }

  const text = (name, label, { hint, optional, wide, ...attributes } = {}) => (
    <Field name={name} label={label} hint={hint} optional={optional} wide={wide} error={errors[name]}>
      <input id={name} name={name} className={styles.control} value={values[name] ?? ""}
        onChange={event => update(name, event.target.value)} maxLength={TEXT_LIMITS[name]} required={!optional}
        aria-invalid={!!errors[name]} aria-describedby={describedBy(name, hint, errors[name])} {...attributes} />
    </Field>
  );
  const choices = (name, label, options = YES_NO) =>
    <Choices name={name} label={label} options={options} value={values[name]} onChange={update} error={errors[name]} />;

  return (
    <main className={styles.portal}>
      <section className={styles.hero} aria-labelledby="einvoice-title">
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <p className={styles.heroKicker}>UAE e-invoicing</p>
            <h1 id="einvoice-title">Crown Excel e-invoice registration</h1>
            <p className={styles.heroDescription}>Submit your company and invoicing details to complete your partner registration.</p>
            {!reference && (
              <a className={styles.heroAction} href="#einvoice-registration-form">
                Go to the form <ArrowDown size={17} aria-hidden="true" />
              </a>
            )}
          </div>
          <Image className={styles.heroArt} src={heroArt} alt="" unoptimized loading="eager" fetchPriority="high" />
        </div>
      </section>
      <div className={styles.main}>
        {reference ? (
          <section className={styles.success}>
            <CircleCheck size={42} aria-hidden="true" />
            <h2 ref={heading} tabIndex={-1}>Registration submitted</h2>
            <p>Crown Excel has received your company and invoicing details.</p>
            <p className={styles.reference}>Submission reference <strong>{reference}</strong></p>
          </section>
        ) : (
          <div className={styles.workspace}>
            <Progress step={step} furthest={furthest} goTo={showStep} />
            <form id="einvoice-registration-form" className={styles.panel} ref={form} onSubmit={advance} noValidate tabIndex={-1}>
              <div className={styles.panelBody}>
                <header className={styles.panelHeading}>
                  <span className={styles.headingIcon}><Icon size={21} aria-hidden="true" /></span>
                  <div>
                    <p>Step {step + 1} of {STEPS.length}</p>
                    <h2 ref={heading} tabIndex={-1}>{STEPS[step].title}</h2>
                  </div>
                </header>
                <p className={styles.stepIntro}>{STEPS[step].intro}</p>
                <fieldset disabled={busy} className={styles.stepFields} aria-label={STEPS[step].title}>
                  {step === 0 && (
                    <>
                      <div>
                        <p className={styles.label}>Date &amp; time of form fill-up</p>
                        <DubaiClock initialTime={formStartedAt} />
                      </div>
                      <Field name="relationship" label="Partner relationship" error={errors.relationship}>
                        <div className={styles.select}>
                          <select id="relationship" name="relationship" className={styles.control} value={values.relationship ?? ""}
                            onChange={event => update("relationship", event.target.value)} required
                            aria-invalid={!!errors.relationship} aria-describedby={describedBy("relationship", false, errors.relationship)}>
                            <option value="">Select your relationship</option>
                            {RELATIONSHIPS.map(option => <option key={option}>{option}</option>)}
                          </select>
                          <ChevronDown size={16} aria-hidden="true" />
                        </div>
                      </Field>
                      {choices("uaeRegistered", "Is your company registered in the UAE?")}
                      <div className={styles.consent}>
                        <ShieldCheck size={19} aria-hidden="true" />
                        <div>
                          <p className={styles.label}>Data consent <span className={styles.required}>*</span></p>
                          <label>
                            <input type="checkbox" name="consent" checked={fields.consent} required
                              aria-invalid={!!errors.consent} aria-describedby={describedBy("consent", false, errors.consent)}
                              onChange={event => update("consent", event.target.checked)} />
                            <span>{CONSENT_TEXT}</span>
                          </label>
                          <FieldError name="consent" error={errors.consent} />
                        </div>
                      </div>
                    </>
                  )}
                  {step === 1 && (
                    <>
                      {text("entityName", "Registered entity name", { autoComplete: "organization" })}
                      <div className={styles.fieldGrid}>
                        <SearchSelect name="country" label="Country of registration" placeholder="Search or select a country"
                          options={COUNTRIES} value={fields.country} onChange={update} error={errors.country} />
                        {text("registrationNumber", "Company registration number")}
                      </div>
                      {text("taxId", "Tax / VAT identification number (home country)", {
                        hint: "Enter “Not applicable” if your country does not issue one.",
                      })}
                      <CertificateUpload certificate={certificate} error={errors.certificate} onChange={changeCertificate} />
                      <h3 className={styles.sectionTitle}>Registered address</h3>
                      {text("address1", "Address line 1", { autoComplete: "address-line1", placeholder: "Office, unit or building" })}
                      {text("address2", "Address line 2", { autoComplete: "address-line2", placeholder: "Street or landmark", optional: true })}
                      <div className={styles.fieldGrid}>
                        {text("city", "City", { autoComplete: "address-level2" })}
                        {text("postalCode", "PO Box / Postal code", { autoComplete: "postal-code" })}
                      </div>
                    </>
                  )}
                  {step === 2 && (
                    <>
                      {choices("corporateTax", "Registered for UAE Corporate Tax?")}
                      <div className={styles.divider} />
                      {choices("vat", "Registered for UAE VAT?")}
                    </>
                  )}
                  {step === 3 && (
                    <>
                      <div className={styles.info}><Info size={19} aria-hidden="true" />
                        <p>Your Accredited Service Provider (ASP) can confirm your Peppol ID. For a UAE TIN, use <strong>0235:1234567890</strong> as the format.</p>
                      </div>
                      {choices("peppolApplicable", "Is Peppol applicable for your company?", PEPPOL_OPTIONS)}
                      {fields.peppolApplicable === "Yes" && (
                        <>
                          {text("peppolId", "Peppol ID / electronic address", { placeholder: "0235:1234567890" })}
                          <SearchSelect name="aspNumber" label="Accredited Service Provider (ASP)" placeholder="Search by provider name or number"
                            hint={<a href={ASP_REGISTER_URL} target="_blank" rel="noreferrer">UAE Ministry of Finance accredited providers</a>}
                            value={fields.aspNumber} options={ASP_PROVIDERS} onChange={update} error={errors.aspNumber} />
                          <Field name="accreditationNumber" label="ASP accreditation number">
                            <input id="accreditationNumber" className={styles.control} readOnly value={fields.aspNumber}
                              placeholder="Filled when you select a provider" />
                          </Field>
                        </>
                      )}
                      {["No", "Not yet"].includes(fields.peppolApplicable) &&
                        text("appointmentDate", "Expected ASP appointment date", { type: "date", optional: true })}
                    </>
                  )}
                  {step === 4 && (
                    <>
                      <h3 className={styles.sectionTitle}>Person completing this form</h3>
                      <div className={styles.fieldGrid}>
                        {text("fullName", "Full name", { autoComplete: "name" })}
                        {text("designation", "Designation", { autoComplete: "organization-title" })}
                        {text("email", "Email address", { type: "email", autoComplete: "email" })}
                        {text("mobile", "Mobile number", { type: "tel", autoComplete: "tel", placeholder: "+971 50 123 4567" })}
                        {text("invoiceEmail", "Accounts / e-invoice email", {
                          type: "email", placeholder: "accounts@company.ae", wide: true,
                          hint: "Invoices and notifications will go to this address. You can use the same email as above.",
                        })}
                      </div>
                      <Review fields={{ ...fields, formStartedAt, certificate }} onEdit={index => showStep(index, true)} />
                    </>
                  )}
                </fieldset>
              </div>
              <div className={styles.panelFooter}>
                {message && <p className={styles.formError} role="alert">{message}</p>}
                <div className={styles.actions}>
                  <span className={styles.secure}><LockKeyhole size={14} aria-hidden="true" /> Private submission</span>
                  <div>
                    {step > 0 && !editing && (
                      <button type="button" className={styles.secondary} disabled={busy} onClick={() => showStep(step - 1)}>
                        <ArrowLeft size={16} aria-hidden="true" /> Back
                      </button>
                    )}
                    <button className={styles.primary} disabled={busy} type="submit">
                      {busy ? "Submitting…" : step === STEPS_BEFORE_REVIEW ? "Submit registration" : editing ? "Save & return to review" : "Continue"}
                      {!busy && <ArrowRight size={16} aria-hidden="true" />}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        )}
      </div>
    </main>
  );
}
