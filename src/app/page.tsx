import Image from "next/image";
import Link from "next/link";
import { HeroCarousel, type HeroSlide } from "@/components/home/hero-carousel";
import { ScrollRow } from "@/components/home/scroll-row";
import { ProductCard } from "@/components/product-card";
import { SectionHeading } from "@/components/section-heading";
import { getCategories, getProducts, type ProductSummary } from "@/lib/catalog";
import { discountPercent } from "@/lib/money";

const U = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1000&q=80`;

const HERO: HeroSlide[] = [
  {
    id: "wearables",
    eyebrow: "Best deals online on smart watches",
    title: "SMART WEARABLES.",
    offer: "Up to 35% off",
    href: "/c/watches",
    cta: "Shop watches",
    imageUrl: U("1696688713460-de12ac76ebc6"),
    imageAlt: "Black smartwatch showing the time",
  },
  {
    id: "audio",
    eyebrow: "Hear every detail",
    title: "WIRELESS AUDIO.",
    offer: "Headphones and earbuds up to 33% off",
    href: "/c/audio",
    cta: "Shop audio",
    imageUrl: U("1585298723682-7115561c51b7"),
    imageAlt: "Black over-ear headphones on a dark background",
  },
  {
    id: "phones",
    eyebrow: "Upgrade your phone",
    title: "5G SMARTPHONES.",
    offer: "Save up to $300 on flagships",
    href: "/c/mobiles",
    cta: "Shop mobiles",
    imageUrl: U("1709123895560-2a14c2bd235f"),
    imageAlt: "Smartphone with its lock screen on, lying on a wooden table",
  },
];

const TOP_CATEGORIES = [
  { slug: "mobiles", label: "Mobile" },
  { slug: "cosmetics", label: "Cosmetics" },
  { slug: "electronics", label: "Electronics" },
  { slug: "furniture", label: "Furniture" },
  { slug: "watches", label: "Watches" },
  { slug: "decor", label: "Decor" },
  { slug: "accessories", label: "Accessories" },
];

const BRANDS = [
  { name: "Nova", card: "bg-[#313131] text-white", chip: "bg-white/15 text-white", mark: "bg-white text-[#313131]" },
  { name: "Lumio", card: "bg-[#fff3cc] text-ink", chip: "bg-[#ffe082] text-ink", mark: "bg-[#ffc107] text-ink" },
  { name: "Kairo", card: "bg-[#ffece6] text-ink", chip: "bg-[#ffd5c7] text-ink", mark: "bg-[#ff6a1f] text-white" },
  { name: "Pulse", card: "bg-[#e6f4fa] text-ink", chip: "bg-[#c7e6f4] text-ink", mark: "bg-brand text-white" },
  { name: "Sonora", card: "bg-[#efeafe] text-ink", chip: "bg-[#ddd3fb] text-ink", mark: "bg-[#6941c6] text-white" },
  { name: "Arden", card: "bg-[#e9f7ef] text-ink", chip: "bg-[#c9ecd7] text-ink", mark: "bg-save text-white" },
];

const ESSENTIALS = [
  { label: "Daily Essentials", category: "daily-essentials" },
  { label: "Vegetables", category: "vegetables" },
  { label: "Fruits", category: "fresh-fruits" },
  { label: "Strawberry", product: "sweet-strawberries", query: "strawberries" },
  { label: "Mango", product: "honey-gold-mangoes", query: "mangoes" },
  { label: "Cherry", product: "dark-sweet-cherries", query: "cherries" },
];

const maxDiscount = (ps: ProductSummary[]) => Math.max(0, ...ps.map((p) => discountPercent(p.priceCents, p.compareAtCents)));

async function loadHome() {
  const [deals, categories, brandTops, essentials] = await Promise.all([
    getProducts({ categorySlug: "mobiles", sort: "discount", pageSize: 5 }),
    getCategories(),
    Promise.all(BRANDS.map((b) => getProducts({ brands: [b.name], sort: "discount", pageSize: 6 }))),
    Promise.all(
      ESSENTIALS.map((e) =>
        "category" in e && e.category
          ? getProducts({ categorySlug: e.category, sort: "discount", pageSize: 12 })
          : getProducts({ q: e.query, categorySlug: "fresh-fruits", pageSize: 1 }),
      ),
    ),
  ]);
  return { deals, categories, brandTops, essentials };
}

export default async function HomePage() {
  // Errors reach error.tsx rather than being baked into the prerendered page.
  const { deals, categories, brandTops, essentials } = await loadHome();
  const bySlug = new Map(categories.map((c) => [c.slug, c]));

  return (
    <div className="container-page space-y-14 pt-6 sm:space-y-16">
      <HeroCarousel slides={HERO} />

      <section aria-labelledby="deals-heading">
        <SectionHeading id="deals-heading" lead="Grab the best deal on" highlight="Smartphones" href="/c/mobiles" />
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {deals.products.map((p) => (
            <li key={p.id}>
              <ProductCard product={p} />
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="categories-heading">
        <SectionHeading id="categories-heading" lead="Shop From" highlight="Top Categories" href="/search" linkLabel="View All" />
        <ul className="no-scrollbar -mx-1 flex gap-4 overflow-x-auto px-1 pb-2 sm:grid sm:grid-cols-4 sm:gap-6 lg:grid-cols-7">
          {TOP_CATEGORIES.map((t) => {
            const c = bySlug.get(t.slug);
            return (
              <li key={t.slug} className="w-24 shrink-0 sm:w-auto">
                <Link href={`/c/${t.slug}`} className="group flex flex-col items-center gap-3 text-center">
                  <span className="relative aspect-square w-full overflow-hidden rounded-full border-2 border-transparent bg-surface transition group-hover:border-brand group-focus-visible:border-brand">
                    {c?.imageUrl && (
                      <Image src={c.imageUrl} alt="" fill sizes="(min-width: 1024px) 150px, 96px" className="object-cover mix-blend-multiply" />
                    )}
                  </span>
                  <span className="text-sm font-semibold text-ink group-hover:text-brand">{t.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="brands-heading">
        <SectionHeading id="brands-heading" lead="Top" highlight="Electronics Brands" href="/c/electronics" />
        <ScrollRow label="Electronics brands">
          {BRANDS.map((b, i) => {
            const top = brandTops[i].products[0];
            const off = maxDiscount(brandTops[i].products);
            return (
              <Link
                key={b.name}
                href={`/search?brand=${encodeURIComponent(b.name)}`}
                className={`group relative flex h-44 items-stretch overflow-hidden rounded-2xl ${b.card}`}
              >
                <div className="relative z-10 flex flex-1 flex-col justify-between p-5">
                  <span className={`self-start rounded-md px-2.5 py-1 text-[11px] font-bold tracking-[0.15em] uppercase ${b.chip}`}>{b.name}</span>
                  <span className={`flex size-11 items-center justify-center rounded-xl text-xl font-extrabold ${b.mark}`} aria-hidden="true">
                    {b.name[0]}
                  </span>
                  <span className="text-lg font-bold">{off > 0 ? `Up to ${off}% off` : "Shop the range"}</span>
                </div>
                {top?.imageUrl && (
                  <div className="relative w-[45%] shrink-0">
                    <div className="absolute inset-y-0 right-0 left-0 rounded-l-[3rem] bg-black/5" />
                    <Image src={top.imageUrl} alt="" fill sizes="200px" className="object-cover transition duration-300 group-hover:scale-105" />
                  </div>
                )}
                <span className="sr-only">: shop {b.name}</span>
              </Link>
            );
          })}
        </ScrollRow>
      </section>

      <section aria-labelledby="essentials-heading">
        <SectionHeading id="essentials-heading" lead="Daily" highlight="Essentials" href="/c/groceries" />
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {ESSENTIALS.map((e, i) => {
            const products = essentials[i].products;
            const href = "category" in e && e.category ? `/c/${e.category}` : products[0] ? `/p/${products[0].slug}` : "/c/fresh-fruits";
            const image = "category" in e && e.category ? bySlug.get(e.category)?.imageUrl : products[0]?.imageUrl;
            const off = maxDiscount(products);
            return (
              <li key={e.label}>
                <Link href={href} className="group block text-center">
                  <span className="relative block aspect-square overflow-hidden rounded-2xl border border-line bg-surface transition group-hover:border-brand group-hover:shadow-md">
                    {image && <Image src={image} alt="" fill sizes="(min-width: 1024px) 180px, 45vw" className="object-cover transition duration-300 group-hover:scale-105" />}
                  </span>
                  <span className="mt-3 block text-sm text-muted">{e.label}</span>
                  <span className="block text-sm font-bold text-ink">{off > 0 ? `UP to ${off}% OFF` : "Fresh every day"}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
