import { Binary } from "mongodb";
import { NextResponse } from "next/server";
import {
  cleanEinvoiceFields, EINVOICE_COLLECTION, getCertificateType, MAX_CERTIFICATE_SIZE, parseEinvoiceMobile,
  registrationNames, STEPS, validateCertificateContent, validateEinvoice,
} from "@/lib/einvoice";
import { getDb } from "@/lib/mongodb";
import { sendRegistrationConfirmations } from "@/lib/einvoiceMail";

const MAX_REQUEST_SIZE = MAX_CERTIFICATE_SIZE + 32 * 1024;
const FORM_ID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

class RequestTooLarge extends Error {}

async function readForm(request, contentType) {
  if (Number(request.headers.get("content-length")) > MAX_REQUEST_SIZE) throw new RequestTooLarge();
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
  return new Response(new Blob(chunks), { headers: { "Content-Type": contentType } }).formData();
}

export async function POST(request) {
  const contentType = request.headers.get("content-type") || "";
  if (!/^multipart\/form-data\s*;/i.test(contentType)) {
    return NextResponse.json({ message: "Send the form and certificate together." }, { status: 415 });
  }

  let form, values;
  try {
    form = await readForm(request, contentType);
    values = JSON.parse(form.get("details"));
    if (!values || typeof values !== "object" || Array.isArray(values)) throw new Error();
  } catch (error) {
    if (error instanceof RequestTooLarge) {
      return NextResponse.json({
        message: "The certificate exceeds the 5 MB limit.",
        step: 1,
        errors: { certificate: "Choose a file that is 5 MB or smaller." },
      }, { status: 413 });
    }
    return NextResponse.json({ message: "The submitted form could not be read. Please try again." }, { status: 400 });
  }

  const formId = values.formId;
  const formStartedAt = new Date(typeof values.formStartedAt === "string" ? values.formStartedAt : "");
  const receivedAt = new Date();
  if (typeof formId !== "string" || !FORM_ID.test(formId) || Number.isNaN(formStartedAt.valueOf()) ||
    formStartedAt.toISOString() !== values.formStartedAt || formStartedAt > receivedAt) {
    return NextResponse.json({ message: "The form could not be verified. Please reload and try again." }, { status: 400 });
  }

  const fields = cleanEinvoiceFields(values);
  const upload = form.get("certificate");
  const certificate = upload instanceof File ? upload : null;
  for (let step = 0; step < STEPS.length; step++) {
    const errors = validateEinvoice(fields, certificate, step);
    if (Object.keys(errors).length) {
      return NextResponse.json({ message: "Check the highlighted fields.", step, errors }, { status: 400 });
    }
  }

  const certificateError = await validateCertificateContent(certificate);
  if (certificateError) {
    return NextResponse.json({
      message: "The certificate could not be accepted.",
      step: 1,
      errors: { certificate: certificateError },
    }, { status: 400 });
  }

  try {
    const mobile = parseEinvoiceMobile(fields.mobile, fields.mobileCountry).number;
    const bytes = Buffer.from(await certificate.arrayBuffer());
    const name = certificate.name.replace(/[\u0000-\u001f\u007f/\\]/g, "_").slice(-255);
    const { mime } = getCertificateType(name);
    const db = await getDb();
    const collection = db.collection(EINVOICE_COLLECTION);
    const id = formId.toLowerCase();
    let inserted = false;
    try {
      const result = await collection.updateOne({ _id: id }, { $setOnInsert: {
        ...fields, mobile, ...registrationNames(fields), formStartedAt, createdAt: receivedAt,
        confirmationStatus: "pending",
        certificate: { name, type: mime, size: bytes.length, data: new Binary(bytes) },
      } }, { upsert: true });
      inserted = result.upsertedCount === 1;
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
    // Only the request that created the registration can trigger mail.
    if (inserted) {
      let confirmationStatus;
      try {
        confirmationStatus = await sendRegistrationConfirmations(fields, id);
      } catch (error) {
        confirmationStatus = "failed";
        console.error("Could not send e-invoicing confirmations", id, error.name);
      }
      try {
        await collection.updateOne({ _id: id }, { $set: { confirmationStatus } });
      } catch (error) {
        console.error("Could not record e-invoicing confirmation status", id, error.name);
      }
    }
    return NextResponse.json({ reference: id }, { status: 201 });
  } catch (error) {
    console.error("Failed to save e-invoice registration", error.name);
    return NextResponse.json({ message: "We couldn’t save your registration. Your answers are still here. Please try again." }, { status: 503 });
  }
}
