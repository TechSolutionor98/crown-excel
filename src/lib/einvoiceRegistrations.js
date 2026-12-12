export const REGISTRATION_HEADERS = [
  "#", "Registered entity", "Contact name", "Email", "Mobile", "Country", "Relationship", "Submitted at",
];
export const REGISTRATION_SORT = { createdAt: -1, _id: -1 };
export const REGISTRATION_PAGE_SIZES = [10, 20, 50, 100];
export const DEFAULT_REGISTRATION_PAGE_SIZE = 20;
export const MAX_REGISTRATION_SEARCH_LENGTH = 120;

const searchFields = ["entityName", "fullName", "email", "mobile", "country", "countryName", "relationship"];

export function normalizeRegistrationSearch(value) {
  return typeof value === "string" ? value.trim().slice(0, MAX_REGISTRATION_SEARCH_LENGTH) : "";
}

export function normalizeRegistrationPageSize(value) {
  const size = Number(value);
  return REGISTRATION_PAGE_SIZES.includes(size) ? size : DEFAULT_REGISTRATION_PAGE_SIZE;
}

export function registrationPageHref(query, pageSize, page = 1) {
  const params = new URLSearchParams({ pageSize });
  if (query) params.set("q", query);
  if (page > 1) params.set("page", String(page));
  return `/admin/einvoice?${params}`;
}

export function registrationFilter(query) {
  if (!query) return {};
  const literal = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = { $regex: literal, $options: "i" };
  return { $or: searchFields.map(field => ({ [field]: match })) };
}

export function registrationCsvRow(values) {
  return values.map(value => {
    const text = String(value ?? "");
    const safe = /^\s*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(",");
}
