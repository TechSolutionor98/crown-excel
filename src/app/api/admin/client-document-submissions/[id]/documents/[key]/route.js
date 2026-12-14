import { withSubmissionAdmin } from "@/lib/clientDocumentAdmin";
import { serveDocument } from "../../serveDocument";

export async function GET(request, { params }) {
  return withSubmissionAdmin(async collection => {
    const { id, key } = await params;
    return serveDocument(collection, request, id, key);
  });
}
