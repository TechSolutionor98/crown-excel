import { createHmac } from "node:crypto";
import jwt from "jsonwebtoken";
import { ObjectId } from "mongodb";
import { cookies } from "next/headers";
import { getDb } from "./mongodb";
import { pageAccessForUser } from "./adminAccess";

const COOKIE = "crownexcel_admin_session";
const AUDIENCE = "crownexcel-admin";
const SESSION_SECONDS = 8 * 60 * 60;
const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" };
const hasSessionRole = roles => Array.isArray(roles) && roles.length > 0;
function signingKey() {
  const secret = process.env.JWT_SECRET || process.env.ADMIN_PASSWORD;
  if (!secret) return null;
  return createHmac("sha256", secret).update(process.env.ADMIN_PASSWORD || AUDIENCE).digest();
}
export function setAdminSession(response, userId, roles) {
  const key = signingKey();
  if (key && hasSessionRole(roles)) {
    const token = jwt.sign({}, key, { algorithm: "HS256", subject: userId, audience: AUDIENCE, expiresIn: SESSION_SECONDS });
    response.cookies.set(COOKIE, token, { ...cookieOptions, maxAge: SESSION_SECONDS });
  } else {
    clearAdminSession(response);
  }
}
export function clearAdminSession(response) {
  response.cookies.set(COOKIE, "", { ...cookieOptions, maxAge: 0 });
}

export async function getAdminSessionUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  const key = signingKey();
  if (!key || !token) return null;
  let userId;
  try {
    ({ sub: userId } = jwt.verify(token, key, { algorithms: ["HS256"], audience: AUDIENCE }));
  } catch {
    return null;
  }
  if (userId === "super_admin") {
    return process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD
      ? { id: userId, role: "super_admin", roles: ["super_admin"], pageAccess: null }
      : null;
  }
  if (typeof userId !== "string" || !ObjectId.isValid(userId)) return null;
  const db = await getDb();
  const user = await db.collection("cms_users").findOne(
    { _id: new ObjectId(userId), status: "active" },
    { projection: { name: 1, email: 1, role: 1, roles: 1, pageAccess: 1 } },
  );
  if (!user) return null;
  const roles = Array.isArray(user.roles) && user.roles.length ? user.roles : [user.role];
  return { ...user, id: userId, roles, pageAccess: user.pageAccess || null };
}

export async function getAdminSessionRoles() {
  const user = await getAdminSessionUser();
  return user?.roles || [];
}

export async function hasAdminPageAccess(path, action = "view") {
  const user = await getAdminSessionUser();
  if (!user) return false;
  const level = pageAccessForUser(user, path);
  if (path === "/admin/users" && !user.pageAccess) {
    if (action === "edit") return user.roles.includes("super_admin");
    return level === "view" || level === "edit";
  }
  return action === "edit" ? level === "edit" : level === "view" || level === "edit";
}
