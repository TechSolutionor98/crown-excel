"use client";

import { usePathname, useSelectedLayoutSegment } from "next/navigation";
import Navbar from "@/Components/Navbar/navbar";
import Footer from "@/Components/Footer/footer";
import ScrollToTopButton from "@/app/_components/ScrollToTopButton/ScrollToTopButton";

import { RouteStatusProvider } from "@/context/RouteStatusContext";

export default function LayoutShell({ children, initialInactiveRoutes = [] }) {
  const pathname = usePathname();
  const segment = useSelectedLayoutSegment();
  const isAdminRoute = pathname?.startsWith("/admin");
  const isPortal = segment === "einvoice" || segment === "credit-application";
  const showMainNavigation = !isAdminRoute && !isPortal;

  return (
    <RouteStatusProvider initialInactiveRoutes={initialInactiveRoutes}>
      {showMainNavigation && <Navbar />}
      {children}
      {showMainNavigation && <Footer />}
      {!isAdminRoute && <ScrollToTopButton />}
    </RouteStatusProvider>
  );
}
