import { randomUUID } from "node:crypto";
import Image from "next/image";
import { connection } from "next/server";
import crownExcelLogo from "@/Components/Images/Mobile-logo.png";
import EinvoiceForm from "./EinvoiceForm";
import styles from "./einvoice.module.css";

const einvoiceUrl = "https://www.crownexcel.ae/einvoice";

export const metadata = {
  title: "E-invoice partner registration",
  description: "Register your company and provide your invoicing details to Crown Excel.",
  alternates: { canonical: einvoiceUrl },
  openGraph: { title: "E-invoice partner registration | Crown Excel", url: einvoiceUrl },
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
