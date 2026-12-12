"use client";

import { useRouter } from "next/navigation";
import { LoaderCircle, Search } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  MAX_REGISTRATION_SEARCH_LENGTH, REGISTRATION_PAGE_SIZES, normalizeRegistrationPageSize,
  normalizeRegistrationSearch, registrationPageHref,
} from "@/lib/einvoiceRegistrations";

const buttonClasses = "rounded-lg px-3.5 py-2 text-sm font-semibold shadow-sm transition-colors";
const SEARCH_DELAY_MS = 250;

export default function RegistrationToolbar({ query, pageSize, canExport }) {
  const router = useRouter();
  const [search, setSearch] = useState(query);
  const [selectedPageSize, setSelectedPageSize] = useState(pageSize);
  const [isNavigating, startNavigation] = useTransition();
  const [isRefreshing, startRefresh] = useTransition();
  const searchTimer = useRef(null);
  const requestedFilters = useRef(registrationPageHref(query, pageSize));
  const isUpdating = isNavigating || normalizeRegistrationSearch(search) !== query || selectedPageSize !== pageSize;
  const exportParams = query ? `?${new URLSearchParams({ q: query })}` : "";

  useEffect(() => {
    function restoreFilters() {
      clearTimeout(searchTimer.current);
      const params = new URLSearchParams(window.location.search);
      const restoredQuery = normalizeRegistrationSearch(params.get("q"));
      const restoredSize = normalizeRegistrationPageSize(params.get("pageSize"));
      requestedFilters.current = registrationPageHref(restoredQuery, restoredSize);
      setSearch(restoredQuery);
      setSelectedPageSize(restoredSize);
    }

    window.addEventListener("popstate", restoreFilters);
    return () => {
      window.removeEventListener("popstate", restoreFilters);
      clearTimeout(searchTimer.current);
    };
  }, []);

  function applyFilters(value, size) {
    clearTimeout(searchTimer.current);
    const href = registrationPageHref(normalizeRegistrationSearch(value), size);
    if (requestedFilters.current === href) return;

    requestedFilters.current = href;
    startNavigation(() => router.replace(href, { scroll: false }));
  }

  function handleSearchChange(event) {
    const value = event.currentTarget.value;
    setSearch(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => applyFilters(value, selectedPageSize), SEARCH_DELAY_MS);
  }

  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
      <form
        role="search"
        onSubmit={event => {
          event.preventDefault();
          applyFilters(search, selectedPageSize);
        }}
        className="flex min-w-0 flex-wrap items-center gap-2"
      >
        <div className="relative w-full sm:w-80">
          {isUpdating
            ? <LoaderCircle size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[#084032] motion-safe:animate-spin" aria-hidden="true" />
            : <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-gray-500" aria-hidden="true" />}
          <input
            aria-label="Search registrations"
            type="search"
            name="q"
            value={search}
            onChange={handleSearchChange}
            maxLength={MAX_REGISTRATION_SEARCH_LENGTH}
            placeholder="Search company, name, email, mobile…"
            className="w-full rounded-lg border border-gray-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-[#084032] focus:ring-2 focus:ring-[#084032]/15"
          />
        </div>
        <button
          type="button"
          disabled={!search}
          onClick={() => {
            setSearch("");
            applyFilters("", selectedPageSize);
          }}
          className="cursor-pointer rounded-lg bg-gray-100 px-3 py-2 text-sm font-medium hover:bg-[#e6f9f0] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Clear
        </button>
        <label className="flex items-center gap-2 text-sm text-gray-600">
          Rows per page:
          <select
            name="pageSize"
            value={selectedPageSize}
            onChange={event => {
              const size = Number(event.currentTarget.value);
              setSelectedPageSize(size);
              applyFilters(search, size);
            }}
            className="cursor-pointer rounded-lg border border-gray-300 px-3 py-2 outline-none focus:border-[#084032]"
          >
            {REGISTRATION_PAGE_SIZES.map(size => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
      </form>
      <span role="status" className="sr-only">{isUpdating ? "Updating registrations…" : ""}</span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => startRefresh(() => router.refresh())}
          disabled={isRefreshing || isUpdating}
          className={`${buttonClasses} cursor-pointer bg-[#00a63e] text-white hover:bg-[#084032] disabled:cursor-wait disabled:opacity-60`}
        >
          {isRefreshing ? "Refreshing…" : "Refresh"}
        </button>
        {canExport && !isUpdating ? (
          <a href={`/api/admin/einvoice/export${exportParams}`} download className={`${buttonClasses} bg-[#084032] text-white hover:bg-[#0a5a47]`}>
            Export CSV
          </a>
        ) : (
          <button type="button" disabled className={`${buttonClasses} cursor-not-allowed bg-[#084032] text-white opacity-50`}>
            Export CSV
          </button>
        )}
      </div>
    </div>
  );
}
