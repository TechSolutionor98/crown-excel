import { withSubmissionAdmin } from "@/lib/clientDocumentAdmin";
import { serveDocument } from "../../serveDocument";
import { hasAdminPageAccess } from '@/lib/adminSession';

export async function GET(request, { params }) {
  if (!(await hasAdminPageAccess('/admin/client-document-submissions', 'view'))) return Response.json({ error: 'View access to Credit Application is required.' }, { status: 403 });
  return withSubmissionAdmin(async collection => {
    const { id, key } = await params;
    return serveDocument(collection, request, id, key);
  });
}
