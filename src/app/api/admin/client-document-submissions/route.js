import { CLIENT_DOCUMENT_STATUSES } from "@/lib/clientDocumentSubmissions";
import { ID, listSubmissions, respond, withSubmissionAdmin } from "@/lib/clientDocumentAdmin";
import { hasAdminPageAccess } from '@/lib/adminSession';

export async function GET(request) {
  if (!(await hasAdminPageAccess('/admin/client-document-submissions', 'view'))) return Response.json({ error: 'View access to Credit Application is required.' }, { status: 403 });
  const params = Object.fromEntries(new URL(request.url).searchParams);
  return withSubmissionAdmin(async collection => respond(await listSubmissions(collection, params)));
}

export async function PATCH(request) {
  if (!(await hasAdminPageAccess('/admin/client-document-submissions', 'edit'))) return Response.json({ error: 'Edit access to Credit Application is required.' }, { status: 403 });
  return withSubmissionAdmin(async collection => {
    if (request.headers.get("sec-fetch-site") === "cross-site") return respond({ message: "Invalid origin." }, 403);
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
      return respond({ message: "Send a valid JSON update." }, 415);
    }
    if (Number(request.headers.get("content-length")) > 16384) return respond({ message: "Update too large." }, 413);
    const payload = await request.json().catch(() => null);
    if (typeof payload?.id !== "string" || !ID.test(payload.id)) return respond({ message: "Invalid submission." }, 400);
    const { status, adminRemarks } = payload;
    const changes = { updatedAt: new Date() };
    if (status !== undefined) {
      if (!CLIENT_DOCUMENT_STATUSES.includes(status)) return respond({ message: "Choose a valid status." }, 400);
      changes.status = status;
    }
    if (adminRemarks !== undefined) {
      if (typeof adminRemarks !== "string" || adminRemarks.length > 2000 ||
          /\p{Cc}/u.test(adminRemarks.replace(/[\r\n]/g, ""))) {
        return respond({ message: "Enter up to 2,000 characters of plain text." }, 400);
      }
      changes.adminRemarks = adminRemarks.trim();
    }
    if (status === undefined && adminRemarks === undefined) return respond({ message: "No changes supplied." }, 400);
    const filter = { _id: payload.id.toLowerCase() };
    if (payload.updatedAt !== undefined) {
      if (typeof payload.updatedAt !== "string" || !Number.isFinite(Date.parse(payload.updatedAt))) {
        return respond({ message: "Invalid update date." }, 400);
      }
      filter.updatedAt = new Date(payload.updatedAt);
    }
    const updated = await collection.findOneAndUpdate(
      filter, { $set: changes },
      { returnDocument: "after", projection: { status: 1, adminRemarks: 1, updatedAt: 1 } },
    );
    if (updated) return respond(updated);
    if (filter.updatedAt) return respond({ message: "This record changed. Reopen the submission before saving." }, 409);
    return respond({ message: "Submission not found." }, 404);
  });
}
