import { randomUUID } from "node:crypto";
import Image from "next/image";
import { connection } from "next/server";
import crownExcelLogo from "@/Components/Images/Mobile-logo.png";
import { EINVOICE_TITLE, EINVOICE_DESCRIPTION } from "@/lib/einvoice";
import EinvoiceForm from "./EinvoiceForm";
import styles from "./einvoice.module.css";

const einvoiceUrl = "https://www.crownexcel.ae/einvoice";

export const metadata = {
  title: EINVOICE_TITLE,
  description: EINVOICE_DESCRIPTION,
  alternates: { canonical: einvoiceUrl },
  openGraph: { title: EINVOICE_TITLE + " | Crown Excel", description: EINVOICE_DESCRIPTION, url: einvoiceUrl },
};

export default async function EinvoicePage() {
  await connection();
  return (
    <>
      <header className={styles.brandHeader}>
        <nav className={styles.brandNav} aria-label="Crown Excel">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Load the homepage with its own security policy. */}
          <a className={styles.brandLink} href="/">
            <Image className={styles.brandLogo} src={crownExcelLogo} alt="Crown Excel" width={144} height={60} />
          </a>
        </nav>
      </header>
      <EinvoiceForm formId={randomUUID()} formStartedAt={new Date().toISOString()} />
    </>
  );
}
