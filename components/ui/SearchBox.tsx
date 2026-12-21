"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";

const MAX_SEARCH_LENGTH = 100;
const DEBOUNCE_MS = 400;

interface SearchBoxProps {
  value?: string;
  placeholder: string;
  paramKey?: string;
}

/**
 * Debounced URL-synced search input.
 * Guards against React StrictMode double-effect navigation hijacks by comparing
 * against the latest searchParams via ref and skipping no-op pushes.
 */
export function SearchBox({
  value,
  placeholder,
  paramKey = "search",
}: SearchBoxProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [draft, setDraft] = useState(value ?? "");
  const isFirstRun = useRef(true);

  const searchParamsRef = useRef(searchParams);
  const pathnameRef = useRef(pathname);
  useEffect(() => {
    searchParamsRef.current = searchParams;
    pathnameRef.current = pathname;
  });

  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      return;
    }
    const handler = setTimeout(() => {
      const term = draft.trim().slice(0, MAX_SEARCH_LENGTH);
      const currentSearch = (
        searchParamsRef.current.get(paramKey) ?? ""
      ).trim();
      if (term === currentSearch) return;
      const params = new URLSearchParams(searchParamsRef.current.toString());
      if (term) params.set(paramKey, term);
      else params.delete(paramKey);
      params.set("page", "1");
      const qs = params.toString();
      router.push(qs ? `${pathnameRef.current}?${qs}` : pathnameRef.current);
    }, DEBOUNCE_MS);
    return () => clearTimeout(handler);
  }, [draft, paramKey, router]);

  return (
    <div className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full border border-input bg-background px-4 sm:h-12 sm:px-5">
      <Search
        className="size-4 shrink-0 text-muted-foreground sm:size-5"
        strokeWidth={1.75}
      />
      <input
        type="search"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        className="h-full w-full min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
      />
    </div>
  );
}
