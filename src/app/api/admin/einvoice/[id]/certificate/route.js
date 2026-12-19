import { getDb } from "@/lib/mongodb";
import { EINVOICE_COLLECTION } from "@/lib/einvoice";
import { hasAdminPageAccess } from "@/lib/adminSession";

const PRIVATE = { "Cache-Control": "private, no-store" };
const PREVIEW_TYPES = new Set(["application/pdf", "image/jpeg", "image/png"]);

export async function GET(request, { params }) {
  try {
    if (!await hasAdminPageAccess('/admin/einvoice', 'view')) return new Response("View access to E-invoice Form is required.", { status: 403, headers: PRIVATE });
    const { id } = await params;
    if (!/^[a-f0-9-]{36}$/.test(id)) return new Response(null, { status: 404, headers: PRIVATE });

    const db = await getDb();
    const submission = await db.collection(EINVOICE_COLLECTION).findOne(
      { _id: id },
      { projection: { certificate: 1 } },
    );
    const certificate = submission?.certificate;
    if (!certificate?.data) return new Response(null, { status: 404, headers: PRIVATE });

    const canPreview = PREVIEW_TYPES.has(certificate.type);
    const disposition = canPreview && new URL(request.url).searchParams.get("view") === "inline" ? "inline" : "attachment";
    const safeName = certificate.name.replace(/[^a-z0-9._-]/gi, "_");
    const utf8Name = encodeURIComponent(certificate.name).replace(/['()*]/g, char =>
      `%${char.charCodeAt(0).toString(16).toUpperCase()}`
    );
    return new Response(certificate.data.value(), {
      headers: {
        ...PRIVATE,
        "Content-Type": canPreview ? certificate.type : "application/octet-stream",
        "Content-Disposition": `${disposition}; filename="${safeName}"; filename*=UTF-8''${utf8Name}`,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
      },
    });
  } catch (error) {
    console.error("Failed to load e-invoice certificate", error.name);
    return new Response("The certificate is temporarily unavailable.", { status: 503, headers: PRIVATE });
  }
}
