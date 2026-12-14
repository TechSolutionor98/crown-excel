import Link from "next/link";
import { getDb } from "@/lib/mongodb";
import { hasEinvoiceAdminAccess } from "@/lib/adminSession";
import { CLIENT_DOCUMENT_COLLECTION } from "@/lib/clientDocumentSubmissions";
import { listSubmissions } from "@/lib/clientDocumentAdmin";
import ClientDocumentSubmissionsClient from "./ClientDocumentSubmissionsClient";

export const metadata = { title: "Client Document Submissions" };
export const dynamic = "force-dynamic";

export default async function ClientDocumentSubmissionsPage({ searchParams }) {
  if (!await hasEinvoiceAdminAccess()) {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-bold text-[#084032]">Client Document Submissions</h1>
        <p>An active administrator session is required to view submissions.</p>
        <Link className="font-medium text-[#084032] underline" href="/admin/login">Sign in as an administrator</Link>
      </div>
    );
  }
  let result;
  try {
    result = await listSubmissions((await getDb()).collection(CLIENT_DOCUMENT_COLLECTION), await searchParams);
  } catch (error) {
    console.error("Failed to load client document submissions", error.name);
    return <p role="alert">Submissions are temporarily unavailable. Refresh to try again.</p>;
  }
  return <ClientDocumentSubmissionsClient {...result} />;
}
