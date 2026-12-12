import { ASP_PROVIDERS } from "../data/einvoiceProviders.js";

export const EINVOICE_HOME = "https://einvoice.crownexcel.ae";
export const EINVOICE_COLLECTION = "einvoice_submissions";
export const MAX_CERTIFICATE_SIZE = 5 * 1024 * 1024;
export const CERTIFICATE_ACCEPT = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";
export const CONSENT_TEXT = "I consent to Crown Excel collecting, storing and using the information provided to set up e-invoicing, manage our business account and meet applicable record-keeping obligations.";

export const RELATIONSHIPS = ["Vendor", "Customer", "Vendor and customer"];
export const YES_NO = ["Yes", "No"];
export const PEPPOL_OPTIONS = [...YES_NO, "Not yet"];

const isoCodes = (
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ " +
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR " +
  "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT " +
  "MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW " +
  "SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM " +
  "US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW"
).split(" ");
const regionNames = new Intl.DisplayNames("en", { type: "region" });
export const COUNTRIES = isoCodes.map(value => ({ value, label: regionNames.of(value) }))
  .sort((a, b) => a.label.localeCompare(b.label, "en"));
const countryNames = new Map(COUNTRIES.map(({ value, label }) => [value, label]));
const providerNames = new Map(ASP_PROVIDERS.map(({ value, label }) => [value, label]));

export const STEPS = [
  { title: "Partner profile", description: "Relationship and consent", intro: "Tell us how your company works with Crown Excel." },
  { title: "Entity & licence", description: "Registration and address", intro: "Enter your company details as they appear on your registration certificate." },
  { title: "Tax registration", description: "UAE Corporate Tax and VAT", intro: "Confirm your company’s UAE tax registration status." },
  { title: "Peppol & TIN details", description: "Electronic invoicing setup", intro: "Tell us how your company is set up to exchange electronic invoices." },
  { title: "Review & submit", description: "Contact details and review", intro: "Add your contact details and check your answers before submitting." },
];

export const FIELD_GROUPS = [
  [["formStartedAt", "Form started on"], ["relationship", "Partner relationship"], ["uaeRegistered", "UAE registered entity"], ["consent", "Data consent"]],
  [["entityName", "Registered entity name"], ["country", "Country of registration"], ["registrationNumber", "Company registration number"], ["taxId", "Tax / VAT identification number"], ["certificate", "Company registration certificate"], ["address1", "Address line 1"], ["address2", "Address line 2"], ["city", "City"], ["postalCode", "PO Box / Postal code"]],
  [["corporateTax", "Registered for UAE Corporate Tax"], ["vat", "Registered for UAE VAT"]],
  [["peppolApplicable", "Peppol applicable"], ["peppolId", "Peppol ID / electronic address"], ["aspNumber", "Accredited Service Provider (ASP)"], ["accreditationNumber", "ASP accreditation number"], ["appointmentDate", "Expected ASP appointment date"]],
  [["fullName", "Full name"], ["designation", "Designation"], ["email", "Email address"], ["mobile", "Mobile number"], ["invoiceEmail", "Accounts / e-invoice email"]],
];

export const TEXT_LIMITS = {
  entityName: 200, registrationNumber: 100, taxId: 100, address1: 200, address2: 200,
  city: 100, postalCode: 30, peppolId: 100, fullName: 150, designation: 120,
  email: 254, mobile: 40, invoiceEmail: 254,
};

const optionFields = ["relationship", "uaeRegistered", "country", "corporateTax", "vat", "peppolApplicable", "aspNumber", "appointmentDate"];
export function cleanEinvoiceFields(values) {
  const fields = Object.fromEntries([...Object.keys(TEXT_LIMITS), ...optionFields].map(key =>
    [key, typeof values[key] === "string" ? values[key].trim() : ""]
  ));
  fields.consent = values.consent === true;
  if (fields.peppolApplicable === "Yes") {
    fields.appointmentDate = "";
  } else {
    fields.peppolId = fields.aspNumber = "";
  }
  return fields;
}

export function validateCertificate(file) {
  if (!file?.size) return "Upload your company registration certificate.";
  if (file.size > MAX_CERTIFICATE_SIZE) return "Choose a file that is 5 MB or smaller.";
  if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) return "Choose a PDF, JPG or PNG file.";
  return "";
}

export function validateEinvoice(fields, certificate, step) {
  const errors = {};
  const required = (key, label) => {
    if (!fields[key]) errors[key] = `Enter ${label}.`;
    else if (fields[key].length > TEXT_LIMITS[key]) errors[key] = `Use ${TEXT_LIMITS[key]} characters or fewer.`;
  };
  const choice = (key, options, message) => {
    if (!options.includes(fields[key])) errors[key] = message;
  };

  if (step === 0) {
    choice("relationship", RELATIONSHIPS, "Select your partner relationship.");
    choice("uaeRegistered", YES_NO, "Select Yes or No.");
    if (!fields.consent) errors.consent = "Confirm your consent to continue.";
  }
  if (step === 1) {
    required("entityName", "the registered entity name");
    if (!countryNames.has(fields.country)) errors.country = "Select a country of registration.";
    required("registrationNumber", "your company registration number");
    required("taxId", "your Tax / VAT ID or ‘Not applicable’");
    const certificateError = validateCertificate(certificate);
    if (certificateError) errors.certificate = certificateError;
    required("address1", "the first line of the registered address");
    if (fields.address2.length > TEXT_LIMITS.address2) errors.address2 = "Use 200 characters or fewer.";
    required("city", "the city");
    required("postalCode", "the PO box or postal code");
  }
  if (step === 2) {
    choice("corporateTax", YES_NO, "Select Yes or No.");
    choice("vat", YES_NO, "Select Yes or No.");
  }
  if (step === 3) {
    choice("peppolApplicable", PEPPOL_OPTIONS, "Select Yes, No or Not yet.");
    if (fields.peppolApplicable === "Yes") {
      required("peppolId", "your Peppol ID");
      if (fields.peppolId && (!/^\d{4}:[a-z0-9][a-z0-9._@+/-]*$/i.test(fields.peppolId) ||
        (fields.peppolId.startsWith("0235:") && !/^0235:\d{10}$/.test(fields.peppolId)))) {
        errors.peppolId = "Use scheme:identifier. For UAE scheme 0235, enter 10 digits after the colon.";
      }
      if (!providerNames.has(fields.aspNumber)) errors.aspNumber = "Select an accredited provider from the list.";
    }
    if (fields.appointmentDate) {
      const date = new Date(fields.appointmentDate);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.appointmentDate) || Number.isNaN(date.valueOf()) ||
        date.toISOString().slice(0, 10) !== fields.appointmentDate) {
        errors.appointmentDate = "Enter a valid appointment date.";
      }
    }
  }
  if (step === 4) {
    required("fullName", "your full name");
    required("designation", "your designation");
    required("email", "your email address");
    required("mobile", "your mobile number");
    required("invoiceEmail", "the accounts / e-invoice email address");
    for (const key of ["email", "invoiceEmail"]) {
      if (fields[key] && !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(fields[key])) {
        errors[key] = "Enter a valid email address.";
      }
    }
    const digits = fields.mobile.replace(/\D/g, "");
    if (fields.mobile && (!/^\+?[\d ().-]+$/.test(fields.mobile) || digits.length < 7 || digits.length > 15)) {
      errors.mobile = "Enter a phone number with 7 to 15 digits, including the country code if applicable.";
    }
  }
  return errors;
}

const dubaiDateTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dubai", dateStyle: "medium", timeStyle: "medium",
});
export function formatDubaiTime(value) {
  return `${dubaiDateTime.format(new Date(value))} (GST)`;
}

export function getReviewRows(fields, step) {
  const group = FIELD_GROUPS[step].filter(([key]) => {
    if (["peppolId", "aspNumber", "accreditationNumber"].includes(key)) return fields.peppolApplicable === "Yes";
    if (key === "appointmentDate") return fields.peppolApplicable !== "Yes";
    return true;
  });
  const display = {
    ...fields,
    formStartedAt: formatDubaiTime(fields.formStartedAt),
    consent: fields.consent ? "Accepted" : "Pending",
    country: fields.countryName || countryNames.get(fields.country),
    certificate: fields.certificate?.name,
    aspNumber: fields.aspName || providerNames.get(fields.aspNumber),
    accreditationNumber: fields.aspNumber,
  };
  return group.map(([key, label]) => ({ key, label, value: display[key] || "—" }));
}

export function registrationNames(fields) {
  return { countryName: countryNames.get(fields.country), aspName: providerNames.get(fields.aspNumber) || "" };
}
