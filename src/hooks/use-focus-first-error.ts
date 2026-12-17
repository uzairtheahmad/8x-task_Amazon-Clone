"use client";

import { useEffect, useRef } from "react";

/**
 * After a form action returns an error, move keyboard and screen-reader focus to
 * the first invalid field, or to the error message when no single field is at fault.
 * Attach the returned ref to the <form>.
 */
export function useFocusFirstError<S extends { status: string }>(state: S) {
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.status !== "error") return;
    const form = formRef.current;
    const target =
      form?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
      form?.querySelector<HTMLElement>('[role="alert"]');
    target?.focus();
  }, [state]);
  return formRef;
}
