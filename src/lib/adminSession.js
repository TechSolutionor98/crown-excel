import { createHmac } from "node:crypto";
import jwt from "jsonwebtoken";
import { ObjectId } from "mongodb";
import { cookies } from "next/headers";
import { getDb } from "./mongodb";

const COOKIE = "crownexcel_admin_session";
const AUDIENCE = "crownexcel-admin";
const SESSION_SECONDS = 8 * 60 * 60;
const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" };
const allowed = roles => roles.some(role => role === "admin" || role === "super_admin");
function signingKey() {
  const secret = process.env.JWT_SECRET || process.env.ADMIN_PASSWORD;
  if (!secret) return null;
  return createHmac("sha256", secret).update(process.env.ADMIN_PASSWORD || AUDIENCE).digest();
}

export function setAdminSession(response, userId, roles) {
  const key = signingKey();
  if (key && allowed(roles)) {
    const token = jwt.sign({}, key, { algorithm: "HS256", subject: userId, audience: AUDIENCE, expiresIn: SESSION_SECONDS });
    response.cookies.set(COOKIE, token, { ...cookieOptions, maxAge: SESSION_SECONDS });
  } else {
    clearAdminSession(response);
  }
}

export function clearAdminSession(response) {
  response.cookies.set(COOKIE, "", { ...cookieOptions, maxAge: 0 });
}

export async function getAdminSessionRoles() {
  const token = (await cookies()).get(COOKIE)?.value;
  const key = signingKey();
  if (!key || !token) return [];
  let userId;
  try {
    ({ sub: userId } = jwt.verify(token, key, { algorithms: ["HS256"], audience: AUDIENCE }));
  } catch {
    return [];
  }
  if (userId === "super_admin") return process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD ? ["super_admin"] : [];
  if (typeof userId !== "string" || !ObjectId.isValid(userId)) return [];
  const db = await getDb();
  const user = await db.collection("cms_users").findOne(
    { _id: new ObjectId(userId), status: "active" },
    { projection: { role: 1, roles: 1 } },
  );
  if (!user) return [];
  return Array.isArray(user.roles) && user.roles.length ? user.roles : [user.role];
}

export async function hasEinvoiceAdminAccess() {
  return allowed(await getAdminSessionRoles());
}
