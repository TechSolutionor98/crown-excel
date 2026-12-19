import { Readable } from "node:stream";
import { hasAdminPageAccess } from "@/lib/adminSession";
import { EINVOICE_COLLECTION, formatDubaiTime } from "@/lib/einvoice";
import {
  REGISTRATION_HEADERS, REGISTRATION_SORT, normalizeRegistrationSearch, registrationCsvRow, registrationFilter,
} from "@/lib/einvoiceRegistrations";
import { getDb } from "@/lib/mongodb";

const privateHeaders = { "Cache-Control": "private, no-store" };
const projection = { entityName: 1, fullName: 1, email: 1, mobile: 1, country: 1, countryName: 1, relationship: 1, createdAt: 1 };

async function* registrationCsv(cursor) {
  yield Buffer.from("\uFEFF" + registrationCsvRow(REGISTRATION_HEADERS) + "\r\n");
  let number = 0;
  for await (const row of cursor) {
    const submittedAt = new Date(row.createdAt ?? "");
    const values = [
      ++number, row.entityName, row.fullName, row.email, row.mobile,
      row.countryName || row.country, row.relationship,
      Number.isNaN(submittedAt.getTime()) ? "" : formatDubaiTime(submittedAt),
    ];
    yield Buffer.from(registrationCsvRow(values) + "\r\n");
  }
}

export async function GET(request) {
  try {
    if (!await hasAdminPageAccess('/admin/einvoice', 'view')) return new Response("View access to E-invoice Form is required.", { status: 403, headers: privateHeaders });

    const query = normalizeRegistrationSearch(new URL(request.url).searchParams.get("q"));
    const collection = (await getDb()).collection(EINVOICE_COLLECTION);
    const cursor = collection.find(registrationFilter(query), { projection }).sort(REGISTRATION_SORT);
    await cursor.hasNext();

    return new Response(Readable.toWeb(Readable.from(registrationCsv(cursor))), {
      headers: {
        ...privateHeaders,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="einvoice-registrations.csv"',
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Failed to export e-invoice registrations", error.name);
    return new Response("Registrations are temporarily unavailable.", { status: 503, headers: privateHeaders });
  }
}
