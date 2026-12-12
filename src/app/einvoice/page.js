import { randomUUID } from "node:crypto";
import { connection } from "next/server";
import { EINVOICE_HOME } from "@/lib/einvoice";
import EinvoiceForm from "./EinvoiceForm";

export const metadata = {
  title: "E-invoice partner registration",
  description: "Register your company and provide your invoicing details to Crown Excel.",
  alternates: { canonical: EINVOICE_HOME },
  openGraph: { title: "E-invoice partner registration | Crown Excel", url: EINVOICE_HOME },
};

export default async function EinvoicePage() {
  await connection();
  return <EinvoiceForm formId={randomUUID()} formStartedAt={new Date().toISOString()} />;
}
