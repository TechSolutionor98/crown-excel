import { randomUUID } from "node:crypto";
import Image from "next/image";
import { connection } from "next/server";
import crownExcelLogo from "@/Components/Images/Mobile-logo.png";
import { EINVOICE_HOME } from "@/lib/einvoice";
import EinvoiceForm from "./EinvoiceForm";
import styles from "./einvoice.module.css";

export const metadata = {
  title: "E-invoice partner registration",
  description: "Register your company and provide your invoicing details to Crown Excel.",
  alternates: { canonical: EINVOICE_HOME },
  openGraph: { title: "E-invoice partner registration | Crown Excel", url: EINVOICE_HOME },
};

export default async function EinvoicePage() {
  await connection();
  return (
    <>
      <header className={styles.brandHeader}>
        <nav className={styles.brandNav} aria-label="Crown Excel">
          <a className={styles.brandLink} href="https://www.crownexcel.ae/">
            <Image className={styles.brandLogo} src={crownExcelLogo} alt="Crown Excel" width={144} height={60} />
          </a>
        </nav>
      </header>
      <EinvoiceForm formId={randomUUID()} formStartedAt={new Date().toISOString()} />
    </>
  );
}
