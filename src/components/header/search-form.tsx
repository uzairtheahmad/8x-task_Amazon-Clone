"use client";

import Form from "next/form";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { CloseIcon, ListIcon, SearchIcon } from "@/components/icons";

export function SearchForm({ id = "site-search" }: { id?: string }) {
  const params = useSearchParams();
  const [value, setValue] = useState(params.get("q") ?? "");
  const input = useRef<HTMLInputElement>(null);

  return (
    <Form action="/search" role="search" className="relative flex w-full items-center rounded-xl bg-sky">
      <label htmlFor={id} className="sr-only">
        Search products
      </label>
      <button
        type="submit"
        className="flex size-11 shrink-0 items-center justify-center rounded-l-xl text-brand hover:text-brand-dark"
        aria-label="Search"
      >
        <SearchIcon size={18} />
      </button>
      <input
        ref={input}
        id={id}
        name="q"
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && value) {
            e.preventDefault();
            setValue("");
          }
        }}
        maxLength={100}
        autoComplete="off"
        enterKeyHint="search"
        placeholder="Search essentials, groceries and more..."
        className="h-11 min-w-0 flex-1 bg-transparent pr-2 text-base text-ink placeholder:text-muted/80 focus:outline-none sm:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            setValue("");
            input.current?.focus();
          }}
          className="flex size-11 shrink-0 items-center justify-center text-muted hover:text-ink"
          aria-label="Clear search"
        >
          <CloseIcon size={18} />
        </button>
      ) : (
        <Link
          href="/search"
          className="flex size-11 shrink-0 items-center justify-center text-brand hover:text-brand-dark"
          aria-label="Browse all products"
          title="Browse all products"
        >
          <ListIcon size={18} />
        </Link>
      )}
    </Form>
  );
}

/** Static stand-in rendered while the search params are being read. */
export function SearchFormFallback() {
  return (
    <form action="/search" role="search" className="relative flex w-full items-center rounded-xl bg-sky">
      <label htmlFor="site-search-fallback" className="sr-only">
        Search products
      </label>
      <span className="flex size-11 items-center justify-center text-brand">
        <SearchIcon size={18} />
      </span>
      <input
        id="site-search-fallback"
        name="q"
        type="search"
        placeholder="Search essentials, groceries and more..."
        className="h-11 min-w-0 flex-1 bg-transparent text-base placeholder:text-muted/80 focus:outline-none sm:text-sm"
      />
    </form>
  );
}
