import { CERTIFICATE_ACCEPT, MAX_CERTIFICATE_SIZE, getCertificateType, isEmailAddress, validateCertificateContent } from "./einvoice";

export const CLIENT_DOCUMENT_COLLECTION = "client_document_submissions";
export const MAX_CLIENT_DOCUMENT_SIZE = MAX_CERTIFICATE_SIZE;
export const MAX_CLIENT_SUBMISSION_SIZE = 14 * 1024 * 1024;
export const CLIENT_DOCUMENT_ACCEPT = CERTIFICATE_ACCEPT;
export const CLIENT_DOCUMENT_STATUSES = ["Pending", "Under Review", "Approved", "Rejected"];
export const CLIENT_DOCUMENT_PAGE_SIZES = [10, 20, 50];

export const UNDERTAKING = "I/We hereby apply for a credit facility with Crown Excel. This application does not guarantee automatic approval of credit. Crown Excel has the right to approve or refuse the application. I/We agree to accept the amount and period of credit extended by Crown Excel and understand that the facility is subject to change after approval.";

function field(key, label, options = {}) {
  return { key, label, type: "text", required: true, maxLength: 180, ...options };
}

function upload(key, label, required = true) {
  return { key, label, type: "file", required };
}

const email = { type: "email", maxLength: 254 };
const phone = { type: "tel", maxLength: 35, required: false };
const amount = { inputMode: "decimal", maxLength: 24 };
const optional = { required: false };

export const CREDIT_SECTIONS = [
  {
    key: "company", title: "Company Information",
    fields: [
      field("companyName", "Company Name (As per Trade License)", { autoComplete: "organization", wide: true }),
      field("location", "Location", { maxLength: 400, autoComplete: "street-address" }),
      field("poBox", "P.O. Box", optional),
      field("city", "City", { autoComplete: "address-level2" }),
      field("country", "Country", { autoComplete: "country-name" }),
      field("tradeLicenseNumber", "Trade License Number"),
      field("businessType", "Type of Business", { options: ["Reseller", "Retailer", "Both"] }),
      field("contactNumber", "Telephone Number", { ...phone, autoComplete: "tel" }),
      field("fax", "Fax Number", phone),
      field("companyEmail", "Email Address", { ...email, autoComplete: "email" }),
      field("website", "Website", { ...optional, inputMode: "url", maxLength: 300 }),
      field("incorporationDate", "Date of Incorporation", { type: "date" }),
      field("staffCount", "Number of Staff", { inputMode: "numeric", maxLength: 9 }),
      upload("tradeLicense", "Trade License"),
      upload("chamberCertificate", "Chamber of Commerce Certificate", false),
    ],
  },
  {
    key: "people", title: "Sponsor, Partner & Authorized Signatory",
    fields: [
      field("sponsorName", "Name of Sponsor"),
      upload("sponsorPassport", "Sponsor Passport Copy"),
      field("partnerName", "Name of Partner", optional),
      upload("partnerPassport", "Partner Passport Copy", false),
      field("signatoryName", "Authorized Signatory"),
      upload("signatoryPassport", "Authorized Signatory Passport Copy"),
    ],
  },
  ...["purchasing", "accounts"].map(key => {
    const role = key === "purchasing" ? "Purchasing" : "Accounts";
    return {
      key, title: role + " Contact",
      fields: [
        field(key + "Name", role + " Contact Name"),
        field(key + "Designation", "Designation"),
        field(key + "Email", "Email Address", email),
        upload(key + "Signature", role + " Contact Signature"),
      ],
    };
  }),
  ...Array.from({ length: 4 }, (_, index) => {
    const key = "reference" + (index + 1);
    return {
      key, title: "Business Reference " + (index + 1), reference: index + 1,
      fields: [
        field(key + "Company", "Company Name", optional),
        field(key + "Contact", "Contact Person", optional),
        field(key + "Phone", "Telephone Number", phone),
        field(key + "Limit", "Limit Offered", optional),
        field(key + "Credit", "Type of Credit", optional),
        field(key + "Length", "Length of Business Relationship", optional),
        field(key + "Guarantee", "Guarantee Furnished", optional),
      ],
    };
  }),
  {
    key: "credit", title: "Other Details",
    fields: [
      field("creditLimit", "Credit Limit Requested (AED)", amount),
      field("turnover", "Expected Turnover with Crown Excel (AED)", amount),
    ],
  },
  {
    key: "undertaking", title: "Undertaking", description: UNDERTAKING,
    fields: [
      field("undertakingName", "Name"),
      field("undertakingDesignation", "Designation"),
      upload("undertakingSignature", "Signature"),
      upload("companyStamp", "Company Stamp"),
    ],
  },
  {
    key: "documents", title: "Supporting Documents",
    description: "Your trade license and passport copies are included above. Attach the remaining documents here.",
    fields: [
      upload("emiratesId", "Emirates ID"),
      upload("bankStatement", "Latest Bank Statement (Last 3 Months)"),
      upload("vatCertificate", "VAT Certificate"),
      upload("officeEjari", "Office Ejari", false),
    ],
  },
];

const allFields = CREDIT_SECTIONS.flatMap(section => section.fields);
export const COMPANY_FIELDS = allFields.filter(item => item.type !== "file");
export const CLIENT_DOCUMENT_FIELDS = allFields.filter(item => item.type === "file");

export function readCompanyInfo(form) {
  const company = {};
  const errors = {};
  for (const { key, type, options, maxLength, required } of COMPANY_FIELDS) {
    const entries = form.getAll(key);
    if (entries.length > 1 || (entries.length && typeof entries[0] !== "string")) {
      errors[key] = "Enter a single value.";
      continue;
    }
    const value = entries[0]?.trim() || "";
    if (!value) {
      if (required) errors[key] = "This field is required.";
      continue;
    }
    if (value.length > maxLength || /[\p{Cc}\p{Zl}\p{Zp}<>\u202a-\u202e\u2066-\u2069]/u.test(value)) {
      errors[key] = "Check the length and characters in this field.";
    } else if (!/[\p{L}\p{N}]/u.test(value)) {
      errors[key] = "Enter a valid value.";
    } else if (options && !options.includes(value)) {
      errors[key] = "Select a business type.";
    } else if (type === "email" && !isEmailAddress(value)) {
      errors[key] = "Enter a valid email address, such as name@company.com.";
    } else if (type === "tel" && (!/^\+?[\p{Nd} ().-]+$/u.test(value) || !/^\p{Nd}{7,15}$/u.test(value.replace(/\P{Nd}/gu, "")))) {
      errors[key] = "Enter a number with 7 to 15 digits.";
    } else if (type === "date") {
      const date = new Date(value);
      if (!/^\d{4}-\d\d-\d\d$/.test(value) || !Number.isFinite(date.valueOf()) ||
        date.toISOString().slice(0, 10) !== value || value > new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 10)) {
        errors[key] = "Enter a valid date that is not in the future.";
      }
    } else if (key === "staffCount" && !/^\d+$/.test(value)) {
      errors[key] = "Enter a whole number.";
    } else if (["creditLimit", "turnover"].includes(key) &&
      (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(value) || Number(value.replaceAll(",", "")) <= 0)) {
      errors[key] = "Enter a positive amount, such as 25,000.00.";
    } else if (key === "website" && !/^(?:https?:\/\/)?[^\s/:]+\.[^\s]+$/i.test(value)) {
      errors[key] = "Enter a website, such as www.company.ae.";
    }
    company[key] = value;
  }
  return { company, errors };
}

export function documentRequired(field, company) {
  return field.required || (field.key === "partnerPassport" && Boolean(company.partnerName));
}

// Keep the original file keys and labels available to administrators for older submissions.
export const LEGACY_DOCUMENT_FIELDS = [
  upload("tradeLicense", "Trade License"),
  { ...upload("passportCopies", "Passport Copies of Sponsor & Authorized Signatory"), secondKey: "secondPassportCopy" },
  upload("emiratesId", "Emirates ID"),
  upload("vatCertificate", "VAT Certificate"),
  upload("bankStatement", "Bank Statement (Last 3 Months)", false),
  upload("officeEjari", "Office Ejari", false),
];

// Previously submitted records have separate passport and ID files for each person.
export const LEGACY_PERSON_DOCUMENTS = [
  { key: "sponsorPassport", label: "Sponsor Passport Copy" },
  { key: "signatoryPassport", label: "Authorized Signatory Passport Copy" },
  { key: "sponsorEmiratesId", label: "Sponsor Emirates ID" },
  { key: "signatoryEmiratesId", label: "Authorized Signatory Emirates ID" },
];

export const STORED_DOCUMENT_KEYS = [...new Set([
  ...CLIENT_DOCUMENT_FIELDS.map(field => field.key),
  ...LEGACY_DOCUMENT_FIELDS.flatMap(field => field.secondKey ? [field.key, field.secondKey] : [field.key]),
  ...LEGACY_PERSON_DOCUMENTS.map(field => field.key),
])];

export async function validateClientDocuments(files, field, company = {}) {
  if (!files.length) return documentRequired(field, company) ? "Choose this required document." : "";
  if (files.length > 1) return "Choose only one file.";
  for (const file of files) {
    const error = await validateClientDocumentFile(file);
    if (error) return error;
  }
  return "";
}

async function validateClientDocumentFile(file) {
  if (typeof file.name !== "string" || !file.size || file.size > MAX_CLIENT_DOCUMENT_SIZE) {
    return "Choose a non-empty file that is 5 MB or smaller.";
  }
  const type = getCertificateType(file.name);
  if (!type || (file.type && file.type !== type.mime)) return "Choose a PDF, JPG, JPEG or PNG file with the correct extension.";
  const invalid = "The file contents do not match its document type.";
  if (await validateCertificateContent(file)) return invalid;
  try {
    if (type.mime === "application/pdf") {
      const header = await file.slice(0, 8).text();
      const tail = await file.slice(-1024).text();
      return /^%PDF-\d\.\d/.test(header) && /%%EOF\s*$/.test(tail) ? "" : invalid;
    }
    const end = type.mime === "image/png" ? [73, 69, 78, 68, 174, 66, 96, 130] : [255, 217];
    const bytes = new Uint8Array(await file.slice(-end.length).arrayBuffer());
    return file.size > 20 && end.every((value, index) => bytes[index] === value) ? "" : invalid;
  } catch {
    return "This file could not be read. Choose it again.";
  }
}

export function normalizeClientSubmissionSearch(value) {
  return typeof value === "string" ? value.replace(/\p{Cc}/gu, "").trim().slice(0, 120) : "";
}

export function normalizeClientSubmissionPageSize(value) {
  const size = Number(value);
  return CLIENT_DOCUMENT_PAGE_SIZES.includes(size) ? size : CLIENT_DOCUMENT_PAGE_SIZES[1];
}

export function clientSubmissionFilter(query, status) {
  const filters = [];
  if (query) {
    const literal = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = { $regex: literal, $options: "i" };
    filters.push({ $or: [
      { reference: match }, { "company.companyName": match }, { "company.companyEmail": match },
    ] });
  }
  if (CLIENT_DOCUMENT_STATUSES.includes(status)) filters.push({ status });
  return filters.length === 0 ? {} : filters.length === 1 ? filters[0] : { $and: filters };
}

export function clientSubmissionPageHref(query, status, pageSize, page = 1) {
  const params = new URLSearchParams({ pageSize: String(pageSize) });
  if (query) params.set("q", query);
  if (CLIENT_DOCUMENT_STATUSES.includes(status)) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  return `/admin/client-document-submissions?${params}`;
}

export function formatClientSubmissionDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "—";
  return new Intl.DateTimeFormat("en-AE", {
    timeZone: "Asia/Dubai", dateStyle: "medium", timeStyle: "short",
  }).format(date);
}
