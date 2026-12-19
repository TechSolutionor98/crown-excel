"use client";

import { useEffect, useState } from "react";
import { pageAccessForUser } from "@/lib/adminAccess";

export function useAdminPageAccess(path) {
  const [access, setAccess] = useState("none");

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (active && data?.user) setAccess(pageAccessForUser(data.user, path));
      })
      .catch(() => { if (active) setAccess("none"); });
    return () => { active = false; };
  }, [path]);

  return { canView: access === "view" || access === "edit", canEdit: access === "edit" };
}
