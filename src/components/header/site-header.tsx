import Link from "next/link";
import { Suspense } from "react";
import { PinIcon, TagIcon, TruckIcon } from "@/components/icons";
import { CategoryNav, CategoryNavFallback } from "@/components/header/category-nav";
import { MenuDrawer } from "@/components/header/menu-drawer";
import { SearchForm, SearchFormFallback } from "@/components/header/search-form";
import { AccountLink, AccountLinkFallback, CartLink, CartLinkView } from "@/components/header/user-links";
import { Logo } from "@/components/logo";
import { getDepartments } from "@/lib/catalog";
import { FREE_SHIPPING_THRESHOLD_CENTS } from "@/lib/shipping";
import { formatPrice } from "@/lib/money";

export async function SiteHeader() {
  let departments: Awaited<ReturnType<typeof getDepartments>> = [];
  try {
    departments = await getDepartments();
  } catch {
    departments = [];
  }

  return (
    <header className="bg-white">
      <div className="hidden bg-surface text-xs text-muted sm:block">
        <div className="container-page flex h-9 items-center justify-between gap-4">
          <p>Welcome to Shoplane, your everyday online store!</p>
          <ul className="flex items-center gap-5">
            <li className="flex items-center gap-1.5">
              <PinIcon size={15} className="text-brand" />
              Free delivery on orders over {formatPrice(FREE_SHIPPING_THRESHOLD_CENTS)}
            </li>
            <li className="h-4 w-px bg-line" aria-hidden="true" />
            <li>
              <Link href="/orders/track" className="flex items-center gap-1.5 hover:text-brand">
                <TruckIcon size={15} className="text-brand" />
                Track your order
              </Link>
            </li>
            <li className="h-4 w-px bg-line" aria-hidden="true" />
            <li>
              <Link href="/search?deals=1" className="flex items-center gap-1.5 hover:text-brand">
                <TagIcon size={15} className="text-brand" />
                All Offers
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="container-page grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-3 py-3 sm:py-4 lg:grid-cols-[auto_auto_minmax(0,1fr)_auto] lg:gap-x-6">
        <div className="flex items-center gap-3">
          <MenuDrawer departments={departments} />
        </div>
        <Logo className="justify-self-start lg:mr-4" />
        <div className="col-span-3 row-start-2 lg:col-span-1 lg:row-start-auto lg:max-w-[480px] lg:justify-self-center lg:w-full">
          <Suspense fallback={<SearchFormFallback />}>
            <SearchForm />
          </Suspense>
        </div>
        <nav aria-label="Account and cart" className="col-start-3 row-start-1 flex items-center gap-1 lg:col-start-4 lg:gap-3">
          <Suspense fallback={<AccountLinkFallback />}>
            <AccountLink />
          </Suspense>
          <span className="hidden h-6 w-px bg-line lg:block" aria-hidden="true" />
          <Suspense fallback={<CartLinkView count={null} />}>
            <CartLink />
          </Suspense>
        </nav>
      </div>

      <nav aria-label="Departments" className="border-y border-line">
        <div className="container-page">
          <Suspense fallback={<CategoryNavFallback departments={departments} />}>
            <CategoryNav departments={departments} />
          </Suspense>
        </div>
      </nav>
    </header>
  );
}
