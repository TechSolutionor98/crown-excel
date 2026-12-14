import { STORED_DOCUMENT_KEYS } from "@/lib/clientDocumentSubmissions";
import { ID, PRIVATE as privateHeaders } from "@/lib/clientDocumentAdmin";

const PRIVATE = {
  ...privateHeaders,
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
};
const PREVIEW_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);
const fieldKeys = new Set(STORED_DOCUMENT_KEYS);

function attachmentName(name) {
  return String(name || "document").replace(/[^a-z0-9._-]/gi, "_").slice(-180) || "document";
}

export async function serveDocument(collection, request, id, key) {
  if (!ID.test(id) || !fieldKeys.has(key)) return new Response(null, { status: 404, headers: PRIVATE });
  const submission = await collection.findOne(
    { _id: id.toLowerCase() },
    { projection: { [`documents.${key}`]: 1 } },
  );
  const file = submission?.documents?.[key];
  if (!file?.data) return new Response(null, { status: 404, headers: PRIVATE });
  const mime = PREVIEW_TYPES.has(file.type) ? file.type : "application/octet-stream";
  const inline = PREVIEW_TYPES.has(file.type) && new URL(request.url).searchParams.get("view") === "inline";
  const safeName = attachmentName(file.name);
  const encodedName = encodeURIComponent(file.name || safeName).replace(/['()*]/g, value => `%${value.charCodeAt(0).toString(16).toUpperCase()}`);
  return new Response(file.data.value(), {
    headers: {
      ...PRIVATE,
      "Content-Type": mime,
      "Content-Length": String(file.size || file.data.length()),
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${safeName}"; filename*=UTF-8''${encodedName}`,
    },
  });
}
