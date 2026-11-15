"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export function ListPagination({
  total,
  page,
  pageSize,
  search,
  placeholder,
}: {
  total: number;
  page: number;
  pageSize: number;
  search: string;
  placeholder: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [value, setValue] = useState(search);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  const navigate = useCallback((nextPage: number, nextSearch: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextSearch) params.set("q", nextSearch);
    else params.delete("q");
    if (nextPage > 1) params.set("page", String(nextPage));
    else params.delete("page");
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [pathname, router, searchParams]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (value.trim() !== search) navigate(1, value.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [navigate, value, search]);

  return (
    <div className="list-pagination">
      <label className="list-search">
        <Search size={16} aria-hidden="true" />
        <Input
          type="search"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
        />
      </label>
      <div className="list-page-controls">
        <span>{total ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} dari ${total}` : "Tidak ada data"}</span>
        <button type="button" className="mini-button" disabled={page <= 1} aria-label="Halaman sebelumnya" onClick={() => navigate(page - 1, value.trim())}><ChevronLeft size={16} /></button>
        <span>Halaman {page} / {pageCount}</span>
        <button type="button" className="mini-button" disabled={page >= pageCount} aria-label="Halaman berikutnya" onClick={() => navigate(page + 1, value.trim())}><ChevronRight size={16} /></button>
      </div>
    </div>
  );
}
