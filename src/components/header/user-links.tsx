import Link from "next/link";
import { CartIcon, UserIcon } from "@/components/icons";
import { getUser } from "@/lib/auth";
import { getCartCount } from "@/lib/cart";
import { createClient } from "@/lib/supabase/server";

export async function AccountLink() {
  const user = await getUser();
  let label = "Sign Up/Sign In";
  if (user) {
    const supabase = await createClient();
    const { data } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
    const first = data?.full_name?.split(" ")[0] || user.email?.split("@")[0];
    label = first ? `Hi, ${first}` : "Your account";
  }
  return (
    <Link
      href={user ? "/account" : "/account/sign-in"}
      className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-ink hover:text-brand"
    >
      <UserIcon size={20} className="text-brand" />
      <span className="hidden max-w-36 truncate lg:inline">{label}</span>
      <span className="sr-only lg:hidden">{user ? "Your account" : "Sign up or sign in"}</span>
    </Link>
  );
}

export async function CartLink() {
  let count = 0;
  try {
    count = await getCartCount();
  } catch {
    count = 0;
  }
  return <CartLinkView count={count} />;
}

export function CartLinkView({ count }: { count: number | null }) {
  return (
    <Link href="/cart" className="relative flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-ink hover:text-brand">
      <span className="relative">
        <CartIcon size={22} className="text-brand" />
        {count !== null && count > 0 && (
          <span
            key={count}
            className="absolute -top-2 -right-2.5 flex min-w-5 animate-pop items-center justify-center rounded-full bg-brand px-1 text-[11px] leading-5 font-bold text-white"
          >
            {count > 99 ? "99+" : count}
          </span>
        )}
      </span>
      <span className="hidden lg:inline">Cart</span>
      <span className="sr-only">{count ? `, ${count} item${count === 1 ? "" : "s"}` : ", empty"}</span>
    </Link>
  );
}

export function AccountLinkFallback() {
  return (
    <span className="flex min-h-11 items-center gap-2 px-2 text-sm font-semibold text-muted">
      <UserIcon size={20} className="text-brand" />
      <span className="hidden h-4 w-24 animate-pulse rounded bg-surface lg:inline" />
    </span>
  );
}
