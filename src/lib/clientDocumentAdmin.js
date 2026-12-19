import { NextResponse } from "next/server";
import { hasAdminPageAccess } from "@/lib/adminSession";
import { getDb } from "@/lib/mongodb";
import {
  CLIENT_DOCUMENT_COLLECTION, CLIENT_DOCUMENT_STATUSES, clientSubmissionFilter,
  normalizeClientSubmissionPageSize, normalizeClientSubmissionSearch,
} from "./clientDocumentSubmissions";

export const PRIVATE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Cross-Origin-Resource-Policy": "same-origin" };
export const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const respond = (data, status = 200) => NextResponse.json(data, { status, headers: PRIVATE });

export async function withSubmissionAdmin(handler) {
  try {
    if (!await hasAdminPageAccess("/admin/client-document-submissions", "view")) {
      return respond({ message: "View access to Credit Application is required." }, 403);
    }
    return await handler((await getDb()).collection(CLIENT_DOCUMENT_COLLECTION));
  } catch (error) {
    console.error("Client document request failed", error.name);
    return respond({ message: "Submissions are temporarily unavailable. Please try again." }, 503);
  }
}

export async function listSubmissions(collection, params) {
  const query = normalizeClientSubmissionSearch(params.q);
  const status = CLIENT_DOCUMENT_STATUSES.includes(params.status) ? params.status : "";
  const pageSize = normalizeClientSubmissionPageSize(params.pageSize);
  const requested = Number(params.page);
  const filter = clientSubmissionFilter(query, status);
  const [total, ...values] = await Promise.all([
    collection.countDocuments(filter),
    ...CLIENT_DOCUMENT_STATUSES.map(status => collection.countDocuments({ status })),
  ]);
  const counts = Object.fromEntries(CLIENT_DOCUMENT_STATUSES.map((status, index) => [status, values[index]]));
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Number.isSafeInteger(requested) ? Math.min(Math.max(1, requested), totalPages) : 1;
  const projection = {
    reference: 1, createdAt: 1, status: 1,
    "company.companyName": 1, "company.companyEmail": 1, "company.contactNumber": 1,
    "company.creditLimit": 1, "company.turnover": 1,
  };
  const submissions = await collection.find(filter, { projection })
    .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).toArray();
  return { submissions, total, counts, query, status, page, pageSize, totalPages };
}
