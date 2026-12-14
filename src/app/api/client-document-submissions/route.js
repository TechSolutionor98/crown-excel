import { createHash, randomUUID } from "node:crypto";
import { getCertificateType } from "@/lib/einvoice";
import { Binary } from "mongodb";
import { NextResponse } from "next/server";
import {
  CLIENT_DOCUMENT_COLLECTION, CLIENT_DOCUMENT_FIELDS, MAX_CLIENT_SUBMISSION_SIZE,
  COMPANY_FIELDS, UNDERTAKING, readCompanyInfo, validateClientDocuments,
} from "@/lib/clientDocumentSubmissions";
import { getDb } from "@/lib/mongodb";

const MAX_REQUEST_SIZE = MAX_CLIENT_SUBMISSION_SIZE + 256 * 1024;
const PRIVATE = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;


class RequestTooLarge extends Error {}

async function readMultipartForm(request) {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_REQUEST_SIZE) throw new RequestTooLarge();
  if (!request.body) throw new Error("Missing request body");

  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_REQUEST_SIZE) {
        await reader.cancel().catch(() => {});
        throw new RequestTooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const contentType = request.headers.get("content-type");
  return new Response(new Blob(chunks), { headers: { "Content-Type": contentType } }).formData();
}

function cleanFilename(originalName) {
  const finalName = originalName
    .normalize("NFC")
    .split(/[\\/]/)
    .pop()
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "_")
    .trim()
    .replace(/[. ]+$/g, "")
    .replace(/^\.+/, "");
  const truncated = Array.from(finalName).slice(-180).join("");
  return truncated && truncated !== "." ? truncated : "uploaded-document.pdf";
}

export async function POST(request) {
  const contentType = request.headers.get("content-type") || "";
  if (!/^multipart\/form-data\s*;/i.test(contentType)) {
    return NextResponse.json({ message: "Submit the form and documents together." }, { status: 415, headers: PRIVATE });
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ message: "This submission could not be verified." }, { status: 403, headers: PRIVATE });
  }

  let form;
  try {
    form = await readMultipartForm(request);
    const names = new Set([...COMPANY_FIELDS, ...CLIENT_DOCUMENT_FIELDS].map(field => field.key));
    for (const name of form.keys()) {
      if (!names.has(name)) throw new Error("Unexpected field");
    }
  } catch (error) {
    if (error instanceof RequestTooLarge) {
      return NextResponse.json({
        message: "Choose files up to 5 MB each and 14 MB in total.",
      }, { status: 413, headers: PRIVATE });
    }
    return NextResponse.json({ message: "The submitted form could not be read. Please try again." }, { status: 400, headers: PRIVATE });
  }

  const requestId = request.headers.get("Idempotency-Key") ?? randomUUID();
  if (!UUID_V4.test(requestId)) {
    return NextResponse.json({ message: "Reload the form and submit your documents again." }, { status: 400, headers: PRIVATE });
  }

  const { company, errors: validationErrors } = readCompanyInfo(form);
  const submittedFiles = new Map();
  for (const field of CLIENT_DOCUMENT_FIELDS) {
    const files = form.getAll(field.key);
    const error = await validateClientDocuments(files, field, company);
    if (error) validationErrors[field.key] = error;
    else if (files.length) submittedFiles.set(field.key, files[0]);
  }

  const totalSize = [...submittedFiles.values()].reduce((sum, file) => sum + file.size, 0);
  if (totalSize > MAX_CLIENT_SUBMISSION_SIZE) {
    validationErrors.tradeLicense = "All selected documents together must be 14 MB or smaller.";
  }

  if (Object.keys(validationErrors).length) {
    return NextResponse.json({ message: "Check the highlighted fields.", errors: validationErrors }, {
      status: 400, headers: PRIVATE,
    });
  }

  try {
    const createdAt = new Date();
    const reference = "CDS-" + randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase();
    const hash = createHash("sha256").update(JSON.stringify(company));
    const documents = {};
    for (const [key, file] of submittedFiles) {
      const filename = cleanFilename(file.name);
      const { mime } = getCertificateType(file.name);
      const data = Buffer.from(await file.arrayBuffer());
      hash.update(JSON.stringify([key, filename, mime])).update(createHash("sha256").update(data).digest());
      documents[key] = { name: filename, type: mime, size: data.length, data: new Binary(data) };
    }

    const collection = (await getDb()).collection(CLIENT_DOCUMENT_COLLECTION);
    const fingerprint = hash.digest("hex");
    const id = requestId.toLowerCase();
    // Both retries of a single request and identical submissions after a reload are atomic.
    await collection.createIndex({ fingerprint: 1 }, { unique: true });
    try {
      await collection.insertOne({
        _id: id, reference, fingerprint, company,
        undertaking: UNDERTAKING,
        documents,
        createdAt,
        status: "Pending",
        adminRemarks: "",
        updatedAt: createdAt,
      });
      return NextResponse.json({ reference }, { status: 201, headers: PRIVATE });
    } catch (error) {
      if (error.code !== 11000) throw error;
      const previous = await collection.findOne({ fingerprint }, { projection: { reference: 1 } });
      if (!previous) return NextResponse.json({ message: "This form has already been submitted. Reload to submit new documents." }, { status: 409, headers: PRIVATE });
      return NextResponse.json({ reference: previous.reference, duplicate: true }, { headers: PRIVATE });
    }
  } catch (error) {
    console.error("Failed to save client document submission", error.name);
    return NextResponse.json({ message: "We could not save your documents. Please try again." }, {
      status: 503, headers: PRIVATE,
    });
  }
}
