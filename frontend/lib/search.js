"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

// Page search box that is pre-filled when you arrive from "Search all pages" (?q=...)
export function useUrlSearch() {
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  useEffect(() => { setSearch(params.get("q") || ""); }, [params]);
  return [search, setSearch];
}

// "#12" matches that record number only; anything else matches any of the texts
export function matches(search, id, texts) {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  if (/^#\d+$/.test(q)) return String(id) === q.slice(1);
  return [id, ...texts].some((t) => String(t ?? "").toLowerCase().includes(q));
}
