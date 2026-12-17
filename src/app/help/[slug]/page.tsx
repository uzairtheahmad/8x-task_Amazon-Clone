import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { HELP_PAGES } from "@/lib/help";

export function generateStaticParams() {
  return HELP_PAGES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/help/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = HELP_PAGES.find((p) => p.slug === slug);
  return { title: page?.title ?? "Help" };
}

export default function HelpPage({ params }: PageProps<"/help/[slug]">) {
  return (
    <Suspense fallback={<div className="container-page max-w-3xl py-8"><div className="h-64 animate-pulse rounded-2xl bg-surface" /></div>}>
      <Help params={params} />
    </Suspense>
  );
}

async function Help({ params }: { params: PageProps<"/help/[slug]">["params"] }) {
  const { slug } = await params;
  const page = HELP_PAGES.find((p) => p.slug === slug);
  if (!page) notFound();
  return (
    <div className="container-page max-w-3xl py-8">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Help" }, { label: page.title }]} />
      <h1 className="text-3xl font-extrabold">{page.title}</h1>
      <div className="mt-6 space-y-4 leading-relaxed text-muted">
        {page.body.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <p className="mt-8 text-sm">
        More help:{" "}
        {HELP_PAGES.filter((p) => p.slug !== slug).map((p, i) => (
          <span key={p.slug}>
            {i > 0 && " · "}
            <Link href={`/help/${p.slug}`} className="link">
              {p.title}
            </Link>
          </span>
        ))}
      </p>
    </div>
  );
}
