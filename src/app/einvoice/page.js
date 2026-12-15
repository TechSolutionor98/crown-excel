import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import PortalHeader from "@/Components/Layout/PortalHeader";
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
      <PortalHeader navClassName={styles.brandNav} />
      <EinvoiceForm formId={randomUUID()} formStartedAt={new Date().toISOString()} />
    </>
  );
}
