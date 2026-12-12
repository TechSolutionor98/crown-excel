import { Download, X } from "lucide-react";
import RegistrationViewButton from "./RegistrationViewButton";
import styles from "./registrations.module.css";

export default function ViewRegistration({ reference, company, submittedAt, detailsHref, children }) {
  const dialogId = `einvoice-registration-${reference}`;
  const titleId = `${dialogId}-title`;

  return (
    <>
      <RegistrationViewButton company={company} dialogId={dialogId} />
      <dialog id={dialogId} aria-labelledby={titleId} className={styles.dialog}>
        <header className={styles.dialogHeader}>
          <div>
            <h2 id={titleId}>{company}</h2>
            <p>Submitted {submittedAt}</p>
          </div>
          <form method="dialog">
            <button className={styles.closeIcon} aria-label="Close registration"><X size={21} aria-hidden="true" /></button>
          </form>
        </header>
        <div className={styles.dialogBody} role="region" aria-label="Registration details" tabIndex={0}>{children}</div>
        <footer className={styles.dialogFooter}>
          <form method="dialog"><button className={styles.secondaryButton}>Close</button></form>
          <a className={styles.primaryButton} href={detailsHref} download={`einvoice-${reference}.csv`}>
            <Download size={16} aria-hidden="true" /> Download details (CSV)
          </a>
        </footer>
      </dialog>
    </>
  );
}
