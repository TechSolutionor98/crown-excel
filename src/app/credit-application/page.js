import { ArrowDown, Check, Paperclip } from "lucide-react";
import PortalHeader from "@/Components/Layout/PortalHeader";
import ClientSubmissionForm from "./ClientSubmissionForm";
import styles from "./client-document-submission.module.css";

const url = "https://www.crownexcel.ae/credit-application";
const title = "Credit Application Form";
const description = "Apply for a credit facility with Crown Excel and submit your supporting documents.";

export const metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { title: title + " | Crown Excel", description, url },
};

const checklist = [
  "Trade license and VAT certificate",
  "Emirates ID and passport copies",
  "Bank statement for the last 3 months",
  "Purchasing and accounts contact details",
  "Signatures and company stamp",
];

export default function CreditApplicationPage() {
  return (
    <>
      <PortalHeader navClassName={styles.brandNav} />
      <main className={styles.portal}>
        <header className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.kicker}>Crown Excel Business Credit</p>
            <h1>{title}</h1>
            <p className={styles.intro}>
              Apply for credit with Crown Excel. Enter your company details, request a credit limit and upload your documents for review.
            </p>
            <a className={styles.start} href="#application">
              Go to application <ArrowDown size={17} aria-hidden="true" />
            </a>
          </div>
          <section className={styles.heroNote} aria-labelledby="credit-checklist">
            <h2 id="credit-checklist">What you’ll need</h2>
            <ul>
              {checklist.map(item => (
                <li key={item}><Check size={16} strokeWidth={2.5} aria-hidden="true" />{item}</li>
              ))}
            </ul>
            <p><Paperclip size={16} aria-hidden="true" />PDF, JPG, JPEG or PNG. Up to 5 MB per file and 14 MB in total.</p>
          </section>
        </header>
        <div className={styles.content} id="application">
          <ClientSubmissionForm />
        </div>
      </main>
    </>
  );
}
