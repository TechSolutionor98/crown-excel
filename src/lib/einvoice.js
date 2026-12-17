import { Metadata, PhoneNumber } from "libphonenumber-js/core";
import { AsYouType, getCountries, getCountryCallingCode, parseDigits, parsePhoneNumberFromString } from "libphonenumber-js/max";
import phoneMetadata from "libphonenumber-js/metadata.max";
import { allCountries as countryRegionData } from "country-region-data";
import { ASP_PROVIDERS } from "../data/einvoiceProviders.js";

export const EINVOICE_COLLECTION = "einvoice_submissions";
export const MAX_CERTIFICATE_SIZE = 5 * 1024 * 1024;
export const CERTIFICATE_ACCEPT = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";
export const EINVOICE_TITLE = "UAE E-Invoicing – Partner Registration";
export const EINVOICE_DESCRIPTION = "Register your company details to help Crown Excel prepare for UAE e-invoicing and ensure smooth electronic invoice exchange.";
export const REGISTRATION_CONFIRMATION = "Thank you for completing your registration. Your company details have been successfully submitted to Crown Excel. Our team will review the information and contact your accounts department if any clarification is required.";
export const CONSENT_TEXT = "I consent to Crown Excel collecting, storing and using the information provided to set up e-invoicing, manage our business account, and meet applicable legal and record-keeping requirements.";

export const RELATIONSHIPS = ["Vendor", "Customer", "Both"];
export const YES_NO = ["Yes", "No"];
export const PEPPOL_OPTIONS = [...YES_NO, "Not yet"];
export const UAE_EMIRATES = [
  { value: "Ajman", label: "Ajman" },
  { value: "Umm Al Quwain", label: "Umm Al Quwain" },
  { value: "Ras Al Khaimah", label: "Ras Al Khaimah" },
  { value: "Fujairah", label: "Fujairah" },
  { value: "Abu Dhabi", label: "Abu Dhabi" },
  { value: "Dubai", label: "Dubai" },
  { value: "Sharjah", label: "Sharjah" },
];
export const UAE_TRADE_AUTHORITIES = [
  { value: "DED", label: "DED — Department of Economic Development" },
  { value: "DDA", label: "DDA — Dubai Development Authority" },
  { value: "ADCCI", label: "ADCCI — Abu Dhabi Chamber of Commerce and Industry" },
  { value: "FTA", label: "FTA — Federal Tax Authority" },
  { value: "DMCC", label: "DMCC — Dubai Multi Commodities Centre" },
  { value: "JAFZA", label: "JAFZA — Jebel Ali Free Zone Authority" },
  { value: "ADGM", label: "ADGM — Abu Dhabi Global Market" },
  { value: "DIFC", label: "DIFC — Dubai International Financial Centre" },
];
export const BUYER_REGISTRATION_TYPES = [
  { value: "TL", label: "TL — Commercial / trade license" },
  { value: "CL", label: "CL — Commercial license" },
  { value: "EID", label: "EID — Emirates ID" },
  { value: "PAS", label: "PAS — Passport" },
  { value: "CD", label: "CD — Cabinet decision" },
];

const subdivisionOptionsByCountry = new Map(countryRegionData.map(([, countryCode, regions]) => [
  countryCode,
  regions.map(([name]) => ({ value: name, label: name })),
]));
subdivisionOptionsByCountry.set("AE", UAE_EMIRATES);
// Svalbard and Jan Mayen are selectable in the country list but are not included
// in the dataset's ISO 3166-2 country records.
subdivisionOptionsByCountry.set("SJ", [
  { value: "Svalbard", label: "Svalbard" },
  { value: "Jan Mayen", label: "Jan Mayen" },
]);

export function getSubdivisionOptions(country) {
  return subdivisionOptionsByCountry.get(country) || [];
}

export function getSubdivisionLabel(country) {
  if (country === "AE") return "Emirate / Subdivision";
  if (country === "US") return "State / Territory";
  if (country === "CA") return "Province / Territory";
  if (country === "GB") return "County / Council Area";
  return "State / Province / Region";
}

const CERTIFICATE_TYPES = {
  pdf: { mime: "application/pdf", signature: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  jpg: { mime: "image/jpeg", signature: [0xff, 0xd8, 0xff] },
  jpeg: { mime: "image/jpeg", signature: [0xff, 0xd8, 0xff] },
  png: { mime: "image/png", signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
};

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
const numberingMetadata = new Metadata(phoneMetadata);
export const MOBILE_COUNTRIES = getCountries().map(value => {
  numberingMetadata.selectNumberingPlan(value);
  const mobile = numberingMetadata.type("MOBILE");
  // Identical mobile and fixed-line patterns share one metadata entry.
  const lengths = mobile?.pattern() ? mobile.possibleLengths() : numberingMetadata.type("FIXED_LINE").possibleLengths();
  return { value, label: regionNames.of(value), callingCode: "+" + getCountryCallingCode(value), lengths };
}).sort((a, b) => a.label.localeCompare(b.label, "en"));
const countryNames = new Map(COUNTRIES.map(({ value, label }) => [value, label]));
const mobileCountries = new Map(MOBILE_COUNTRIES.map(country => [country.value, country]));
const providerNames = new Map(ASP_PROVIDERS.map(({ value, label }) => [value, label]));

export const STEPS = [
  { title: "Partner profile", description: "Relationship and consent", intro: "Tell us how your company works with Crown Excel." },
  { title: "Entity & licence", description: "Registration and address", intro: "Enter your company details as they appear on your registration certificate." },
  { title: "Tax registration", description: "UAE Corporate Tax and VAT", intro: "Confirm your company’s UAE tax registration status." },
  { title: "Peppol & TIN details", description: "Electronic invoicing setup", intro: "Tell us how your company is set up to exchange electronic invoices." },
  { title: "Review & submit", description: "Contact details and review", intro: "All contact details are required, including your accounts department email address." },
];

export const FIELD_GROUPS = [
  [["formStartedAt", "Form started on"], ["relationship", "Partner relationship"], ["uaeRegistered", "UAE registered entity"], ["consent", "Data consent"]],
  [["entityName", "Registered entity name"], ["country", "Country of registration"], ["registrationNumber", "Company registration number"], ["emirate", "Emirate / Subdivision"], ["tradeAuthority", "Authority Codes (for Trade Licenses)"], ["buyerRegistrationType", "Buyer Registration Type"], ["taxId", "Tax / VAT identification number"], ["certificate", "Company registration certificate"], ["address1", "Address line 1"], ["address2", "Address line 2"], ["city", "City"], ["postalCode", "PO Box / Postal code"]],
  [["corporateTax", "Registered for UAE Corporate Tax"], ["vat", "Registered for UAE VAT"]],
  [["peppolApplicable", "Peppol applicable"], ["peppolId", "Peppol ID / electronic address"], ["aspNumber", "Accredited Service Provider (ASP)"], ["accreditationNumber", "ASP accreditation number"], ["appointmentDate", "Expected ASP appointment date"]],
  [["fullName", "Full name"], ["designation", "Designation"], ["email", "Email address"], ["mobile", "Mobile number"], ["invoiceEmail", "Accounts Department email address"]],
];

export const TEXT_LIMITS = {
  entityName: 200, registrationNumber: 100, taxId: 100, address1: 200, address2: 200,
  city: 100, postalCode: 30, peppolId: 100, fullName: 150, designation: 120,
  email: 254, mobile: 40, invoiceEmail: 254,
};

const optionFields = ["relationship", "uaeRegistered", "country", "corporateTax", "vat", "peppolApplicable", "aspNumber", "appointmentDate", "mobileCountry", "emirate", "tradeAuthority", "buyerRegistrationType"];
const identifier = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ./_()-]*$/u;
const postalIdentifier = /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .-]*$/u;
const personName = /^[\p{L}\p{M}\p{Zs}\p{Pd}.'’ʻ·・\u200c\u200d]+$/u;
const unsafeFieldCharacters = /[\p{Cc}\p{Zl}\p{Zp}<>\u202a-\u202e\u2066-\u2069]/u;
const emailLocalPart = /^[a-z\d!#$%&'*+/=?^_\x60{|}~-]+(?:\.[a-z\d!#$%&'*+/=?^_\x60{|}~-]+)*$/i;
const emailDomain = /^(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+(?:[a-z]{2,63}|xn--[a-z\d](?:[a-z\d-]{0,57}[a-z\d])?)$/i;

function relationshipLabel(relationship) {
  return relationship === "Vendor and customer" ? "Both" : relationship;
}

export function isEmailAddress(value) {
  const [local, domain, extra] = value.split("@");
  return extra === undefined && Boolean(domain) && local.length <= 64 && emailLocalPart.test(local) && emailDomain.test(domain);
}

export function cleanEinvoiceFields(values) {
  const fields = Object.fromEntries([...Object.keys(TEXT_LIMITS), ...optionFields].map(key =>
    [key, typeof values[key] === "string" ? values[key].trim() : ""]
  ));
  fields.relationship = relationshipLabel(fields.relationship);
  if (/^not applicable$/i.test(fields.taxId)) fields.taxId = "Not applicable";
  if (/^not applicable$/i.test(fields.postalCode)) fields.postalCode = "Not applicable";
  if (fields.country === "AE" && /^[0-9٠-٩۰-۹ ]{1,100}$/.test(fields.taxId)) {
    fields.taxId = parseDigits(fields.taxId);
  }
  fields.consent = values.consent === true;
  if (fields.peppolApplicable === "Yes") {
    fields.appointmentDate = "";
  } else {
    fields.peppolId = fields.aspNumber = "";
  }
  return fields;
}

const phoneCharacters = /^\+?[\p{Nd}\p{Zs}().-]+$/u;

export function parseEinvoiceMobile(value, country) {
  if (!mobileCountries.has(country) || !phoneCharacters.test(value)) return null;
  const parsed = parsePhoneNumberFromString(value, { defaultCountry: country, extract: false });
  if (!parsed || parsed.countryCallingCode !== getCountryCallingCode(country)) return null;
  // A shared calling code can parse to a different territory. Validate with the selected territory's rules.
  const number = new PhoneNumber(country, parsed.nationalNumber, phoneMetadata);
  if (!number.isValid()) return null;
  return ["MOBILE", "FIXED_LINE_OR_MOBILE"].includes(number.getType()) ? number : null;
}

export function getMobileInputDigits(value, country) {
  if (!value) return "";
  if (!phoneCharacters.test(value)) return null;
  if (value.startsWith("+")) return parseEinvoiceMobile(value, country)?.nationalNumber ?? null;

  const formatter = new AsYouType(country);
  formatter.input(value);
  return formatter.getNationalNumber();
}

const digitList = new Intl.ListFormat("en", { type: "disjunction" });
export function mobileLengthHint({ lengths, callingCode }) {
  return "Enter " + digitList.format(lengths.map(String)) + " digits after " + callingCode + ".";
}

export function getMobileError(value, country) {
  if (!value) return "Enter your mobile number.";
  const plan = mobileCountries.get(country);
  if (value.length <= TEXT_LIMITS.mobile && parseEinvoiceMobile(value, country)) return "";
  const digits = getMobileInputDigits(value, country);
  if (digits !== null && !plan.lengths.includes(digits.length)) return mobileLengthHint(plan);
  return "Enter a valid mobile number for " + plan.label + ".";
}

export function getCertificateType(name) {
  const extension = /\.([a-z]+)$/i.exec(name)?.[1].toLowerCase();
  return Object.hasOwn(CERTIFICATE_TYPES, extension) ? CERTIFICATE_TYPES[extension] : null;
}

export function validateCertificate(file) {
  if (!file?.size) return "Upload your company registration certificate.";
  if (file.size > MAX_CERTIFICATE_SIZE) return "Choose a file that is 5 MB or smaller.";
  if (!getCertificateType(file.name)) return "Choose a PDF, JPG or PNG file.";
  return "";
}

export async function validateCertificateContent(file) {
  const error = validateCertificate(file);
  if (error) return error;
  const { signature } = getCertificateType(file.name);
  try {
    const prefix = new Uint8Array(await file.slice(0, signature.length).arrayBuffer());
    if (file.size > signature.length && signature.every((byte, index) => prefix[index] === byte)) return "";
  } catch {
    return "The certificate could not be read. Choose the file again.";
  }
  return "Upload a valid PDF, JPG or PNG file that matches its extension.";
}

const dubaiDate = new Intl.DateTimeFormat("en", { timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit" });
export function getDubaiDate() {
  const parts = Object.fromEntries(dubaiDate.formatToParts().map(({ type, value }) => [type, value]));
  return [parts.year, parts.month, parts.day].join("-");
}

export function validateEinvoice(fields, certificate, step) {
  const errors = {};
  const text = (key, label, isValid, invalidMessage, optional = false) => {
    const value = fields[key];
    if (!value) {
      if (!optional) errors[key] = "Enter " + label + ".";
    } else if (value.length > TEXT_LIMITS[key]) {
      errors[key] = "Use " + TEXT_LIMITS[key] + " characters or fewer.";
    } else if (unsafeFieldCharacters.test(value) || !isValid(value)) {
      errors[key] = invalidMessage;
    }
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
    text("entityName", "the registered entity name", value => /[\p{L}\p{N}]/u.test(value), "Enter the company name as it appears on your certificate.");
    if (!countryNames.has(fields.country)) errors.country = "Select a country of registration.";
    const subdivisionOptions = getSubdivisionOptions(fields.country);
    if (!subdivisionOptions.some(option => option.value === fields.emirate)) {
      errors.emirate = "Select a subdivision for your country of registration.";
    }
    if (!UAE_TRADE_AUTHORITIES.some(option => option.value === fields.tradeAuthority)) {
      errors.tradeAuthority = "Select an authority from the list.";
    }
    if (!BUYER_REGISTRATION_TYPES.some(option => option.value === fields.buyerRegistrationType)) {
      errors.buyerRegistrationType = "Select a buyer registration type from the list.";
    }
    text("registrationNumber", "your company registration number",
      value => identifier.test(value) && /\p{N}/u.test(value), "Enter the registration number shown on your certificate.");
    text("taxId", "your Tax / VAT ID or ‘Not applicable’", value => {
      if (value === "Not applicable") return true;
      if (fields.country === "AE") return /^(?:\d{10}|\d{15})$/.test(value);
      return identifier.test(value) && /\p{N}/u.test(value);
    }, fields.country === "AE" ? "Enter a 10-digit UAE TIN, a 15-digit TRN or ‘Not applicable’."
      : "Enter your Tax / VAT ID as issued or use ‘Not applicable’.");
    const certificateError = validateCertificate(certificate);
    if (certificateError) errors.certificate = certificateError;
    text("address1", "the first line of the registered address",
      value => /[\p{L}\p{N}]/u.test(value), "Enter a street, building or unit for the registered address.");
    text("address2", "the second line of the registered address",
      value => /[\p{L}\p{N}]/u.test(value), "Enter a street or landmark, or leave this field blank.", true);
    text("city", "the city", value => /\p{L}/u.test(value), "Enter a city name.");
    text("postalCode", "the PO Box or postal code", value => {
      if (value === "Not applicable") return true;
      if (fields.country === "AE") return /^(?:P\.?O\.? Box )?\p{Nd}+$/iu.test(value);
      return postalIdentifier.test(value) && /\p{Nd}/u.test(value);
    }, fields.country === "AE" ? "Enter your PO Box number or ‘Not applicable’."
      : "Enter your PO Box or postal code, or use ‘Not applicable’ if neither applies.");
  }
  if (step === 2) {
    choice("corporateTax", YES_NO, "Select Yes or No.");
    choice("vat", YES_NO, "Select Yes or No.");
  }
  if (step === 3) {
    choice("peppolApplicable", PEPPOL_OPTIONS, "Select Yes, No or Not yet.");
    if (fields.peppolApplicable === "Yes") {
      text("peppolId", "your Peppol ID", value => /^\d{4}:[a-z0-9][a-z0-9._@+/-]*$/i.test(value) &&
        (!value.startsWith("0235:") || /^0235:\d{10}$/.test(value)),
        "Use scheme:identifier. For UAE scheme 0235, enter 10 digits after the colon.");
      if (!providerNames.has(fields.aspNumber)) errors.aspNumber = "Select an accredited provider from the list.";
    }
    if (fields.appointmentDate) {
      const date = new Date(fields.appointmentDate);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.appointmentDate) || Number.isNaN(date.valueOf()) ||
        date.toISOString().slice(0, 10) !== fields.appointmentDate) {
        errors.appointmentDate = "Enter a valid appointment date.";
      } else if (fields.appointmentDate < getDubaiDate()) {
        errors.appointmentDate = "Choose today or a future appointment date.";
      }
    }
  }
  if (step === 4) {
    text("fullName", "your full name", value => personName.test(value) && /\p{L}/u.test(value),
      "Use letters and normal name punctuation, such as a hyphen or apostrophe.");
    text("designation", "your designation", value => /\p{L}/u.test(value), "Enter your job title or role.");
    text("email", "your email address", isEmailAddress, "Enter a valid email address, such as name@company.com.");
    text("invoiceEmail", "your accounts department email address", isEmailAddress, "Enter a valid accounts department email address.");
    if (!mobileCountries.has(fields.mobileCountry)) {
      errors.mobileCountry = "Select the country that issued your mobile number.";
    } else {
      const mobileError = getMobileError(fields.mobile, fields.mobileCountry);
      if (mobileError) errors.mobile = mobileError;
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
    relationship: relationshipLabel(fields.relationship),
    formStartedAt: formatDubaiTime(fields.formStartedAt),
    consent: fields.consent ? "Accepted" : "Pending",
    country: fields.countryName || countryNames.get(fields.country),
    emirate: getSubdivisionOptions(fields.country).find(option => option.value === fields.emirate)?.label,
    tradeAuthority: UAE_TRADE_AUTHORITIES.find(option => option.value === fields.tradeAuthority)?.label,
    buyerRegistrationType: BUYER_REGISTRATION_TYPES.find(option => option.value === fields.buyerRegistrationType)?.label,
    certificate: fields.certificate?.name,
    aspNumber: fields.aspName || providerNames.get(fields.aspNumber),
    accreditationNumber: fields.aspNumber,
    mobile: step === 4
      ? parseEinvoiceMobile(fields.mobile, fields.mobileCountry)?.formatInternational() || fields.mobile
      : fields.mobile,
  };
  return group.map(([key, label]) => ({ key, label, value: display[key] || "—" }));
}

export function registrationNames(fields) {
  return { countryName: countryNames.get(fields.country), aspName: providerNames.get(fields.aspNumber) || "" };
}
