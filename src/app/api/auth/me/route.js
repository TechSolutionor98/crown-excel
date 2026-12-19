import { NextResponse } from "next/server";
import { getAdminSessionUser } from "@/lib/adminSession";

export async function GET() {
  const user = await getAdminSessionUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  return NextResponse.json({
    user: {
      name: user.name || "Super Admin",
      email: user.email || process.env.ADMIN_EMAIL || "",
      role: user.role || user.roles[0],
      roles: user.roles,
      pageAccess: user.pageAccess || null,
    },
  }, { headers: { "Cache-Control": "no-store" } });
}
