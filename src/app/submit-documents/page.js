import ClientSubmissionForm from "./ClientSubmissionForm";
import styles from "./client-document-submission.module.css";

export const metadata = {
  title: "Credit Application Form",
  description: "Apply for a credit facility with Crown Excel and submit your supporting documents.",
};

export default function ClientDocumentSubmissionPage() {
  return (
    <main className={styles.portal}>
      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <h1>Credit Application Form</h1>
          <p>Apply for credit with Crown Excel. Fields marked <strong>*</strong> are required.</p>
        </div>
        <div className={styles.heroNote}>
          <span aria-hidden="true" className={styles.lockIcon}>
            <svg viewBox="0 0 24 24" fill="none"><path d="M7 10V7a5 5 0 0 1 10 0v3m-11 0h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Zm5 5v3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
          <div><strong>File requirements</strong><span>PDF, JPG, JPEG or PNG. Up to 5 MB per file and 14 MB in total.</span></div>
        </div>
      </header>
      <div className={styles.content}><ClientSubmissionForm /></div>
    </main>
  );
}
