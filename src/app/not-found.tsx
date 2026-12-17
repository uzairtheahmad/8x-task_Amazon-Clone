import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page py-20 text-center">
      <p className="text-sm font-bold tracking-wide text-brand uppercase">404</p>
      <h1 className="mt-2 text-3xl font-extrabold">We couldn&apos;t find that page</h1>
      <p className="mx-auto mt-3 max-w-md text-muted">
        The product or page may have moved or is no longer available. Try searching, or head back to the home page.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-primary">
          Go to home page
        </Link>
        <Link href="/search" className="btn-secondary">
          Browse all products
        </Link>
      </div>
    </div>
  );
}
