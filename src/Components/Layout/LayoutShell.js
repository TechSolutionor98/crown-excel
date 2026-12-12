"use client";

import { useSyncExternalStore } from "react";
import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import Navbar from "@/Components/Navbar/navbar";
import Footer from "@/Components/Footer/footer";
import ScrollToTopButton from "@/app/_components/ScrollToTopButton/ScrollToTopButton";

import { RouteStatusProvider } from "@/context/RouteStatusContext";

// The hostname only changes with a full navigation.
const subscribeToHostname = () => () => {};
const getSiteOrigin = () => window.location.hostname === "einvoice.crownexcel.ae" ? "https://www.crownexcel.ae" : "";
const getServerSiteOrigin = () => "";

export default function LayoutShell({ children, initialInactiveRoutes = [] }) {
  const pathname = usePathname();
  const segment = useSelectedLayoutSegment();
  const siteOrigin = useSyncExternalStore(subscribeToHostname, getSiteOrigin, getServerSiteOrigin);
  const isAdminRoute = pathname?.startsWith("/admin");
  const showMainNavigation = !isAdminRoute && segment !== "einvoice";

  return (
    <RouteStatusProvider initialInactiveRoutes={initialInactiveRoutes}>
      {showMainNavigation && <Navbar siteOrigin={siteOrigin} />}
      {children}
      {showMainNavigation && <Footer siteOrigin={siteOrigin} />}
      {!isAdminRoute && <ScrollToTopButton />}
    </RouteStatusProvider>
  );
}
