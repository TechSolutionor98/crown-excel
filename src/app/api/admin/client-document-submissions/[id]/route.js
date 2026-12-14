import { ID, respond, withSubmissionAdmin } from "@/lib/clientDocumentAdmin";
import { STORED_DOCUMENT_KEYS } from "@/lib/clientDocumentSubmissions";
import { serveDocument } from "./serveDocument";

const projection = {
  reference: 1, company: 1, sponsor: 1, authorizedSignatory: 1, createdAt: 1, updatedAt: 1,
  status: 1, adminRemarks: 1, declaration: 1, undertaking: 1,
};
for (const key of STORED_DOCUMENT_KEYS) {
  for (const name of ["name", "type", "size"]) projection[`documents.${key}.${name}`] = 1;
}

export async function GET(request, { params }) {
  return withSubmissionAdmin(async collection => {
    const { id } = await params;
    const key = new URL(request.url).searchParams.get("document");
    if (key !== null) return serveDocument(collection, request, id, key);

    const submission = ID.test(id) && await collection.findOne({ _id: id.toLowerCase() }, { projection });
    return submission ? respond({ submission }) : respond({ message: "Submission not found." }, 404);
  });
}
