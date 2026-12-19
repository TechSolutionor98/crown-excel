export const ADMIN_PAGES = [
  { path: "/admin", label: "Dashboard", group: "Management" },
  { path: "/admin/applications", label: "Job Applications", group: "Management" },
  { path: "/admin/contact-submissions", label: "Inquiry Form", group: "Management" },
  { path: "/admin/einvoice", label: "E-invoice Form", group: "Management" },
  { path: "/admin/client-document-submissions", label: "Credit Application", group: "Management" },
  { path: "/admin/reviews", label: "Reviews", group: "Management" },
  { path: "/admin/settings", label: "Business Settings", group: "Management" },
  { path: "/admin/users", label: "Users", group: "Management" },
  { path: "/admin/activity", label: "Activity Logs", group: "Management" },
  { path: "/admin/pages", label: "Pages & Routes", group: "CMS" },
  { path: "/admin/wholesale-landing-page", label: "Wholesale Landing Page", group: "CMS" },
  { path: "/admin/product-catalog-cards", label: "Product Catalog Cards", group: "CMS" },
  { path: "/admin/seo", label: "SEO Manager", group: "CMS" },
  { path: "/admin/redirects", label: "URL Redirects", group: "CMS" },
  { path: "/admin/media", label: "Media Library", group: "CMS" },
  { path: "/admin/blogs", label: "List Blogs", group: "Blogs" },
  { path: "/admin/blogs/add", label: "Add Blog", group: "Blogs" },
  { path: "/admin/blogs/comments", label: "Comment List", group: "Blogs" },
  { path: "/admin/blogs/users", label: "Blog Users", group: "Blogs" },
  { path: "/admin/appointments", label: "Appointment Links", group: "Scheduling" },
];

const ROLE_ROUTES = {
  super_admin: ["*"],
  admin: ["/admin", "/admin/applications", "/admin/contact-submissions", "/admin/einvoice", "/admin/client-document-submissions", "/admin/reviews", "/admin/settings", "/admin/pages", "/admin/wholesale-landing-page", "/admin/product-catalog-cards", "/admin/seo", "/admin/redirects", "/admin/media", "/admin/activity", "/admin/blogs", "/admin/appointments", "/admin/users"],
  client: ["/admin", "/admin/applications", "/admin/contact-submissions", "/admin/reviews", "/admin/settings", "/admin/pages", "/admin/wholesale-landing-page", "/admin/product-catalog-cards", "/admin/seo", "/admin/redirects", "/admin/media", "/admin/blogs", "/admin/appointments"],
  seo: ["/admin", "/admin/seo"],
  blog: ["/admin", "/admin/blogs"],
  editor: ["/admin", "/admin/pages", "/admin/wholesale-landing-page", "/admin/product-catalog-cards", "/admin/redirects", "/admin/media"],
  viewer: ["/admin", "/admin/pages", "/admin/wholesale-landing-page", "/admin/seo"],
};

function routeMatches(path, base) {
  return base === "/admin" ? path === "/admin" || path === "/admin/" : path === base || path.startsWith(base + "/");
}

export function legacyPageAccess(roles = [], path) {
  let access = "none";
  for (const role of roles) {
    const routes = ROLE_ROUTES[role] || [];
    if (routes.some(base => base === "*" || routeMatches(path, base))) {
      // Legacy admins could open User Management but only Super Admins could change accounts.
      if (path === "/admin/users" && role === "admin") {
        access = "view";
        continue;
      }
      if (role !== "viewer") return "edit";
      access = "view";
    }
  }
  return access;
}

export function pageAccessForUser(user, path) {
  if (user?.pageAccess && typeof user.pageAccess === "object" && !Array.isArray(user.pageAccess)) {
    const matchingPage = ADMIN_PAGES
      .filter(page => routeMatches(path, page.path))
      .sort((a, b) => b.path.length - a.path.length)[0];
    return matchingPage ? (user.pageAccess[matchingPage.path] || "none") : "none";
  }
  const roles = Array.isArray(user?.roles) && user.roles.length ? user.roles : (user?.role ? [user.role] : []);
  return legacyPageAccess(roles, path);
}

export function normalizePageAccess(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const normalized = {};
  for (const page of ADMIN_PAGES) {
    const level = value[page.path];
    if (level === "view" || level === "edit") normalized[page.path] = level;
  }
  return normalized;
}
