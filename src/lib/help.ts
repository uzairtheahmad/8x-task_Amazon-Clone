/** Customer service pages linked from the footer. Original copy for this demo store. */
export const HELP_PAGES = [
  {
    slug: "about",
    title: "About Us",
    body: [
      "Shoplane is a demonstration storefront built to show a complete online shopping experience: browsing, search, cart, checkout and order history.",
      "Every product, brand and price here is sample data. Payments run in Stripe test mode, so no real money changes hands and no real goods are shipped.",
    ],
  },
  {
    slug: "terms",
    title: "Terms & Conditions",
    body: [
      "By using this demo store you agree that orders are test orders. They are not offers to sell, and no goods will be delivered.",
      "Use only Stripe's published test card numbers at checkout. Never enter a real card.",
    ],
  },
  {
    slug: "faq",
    title: "FAQ",
    body: [
      "How do I pay? Checkout uses Stripe's hosted payment page in test mode. Use the card 4242 4242 4242 4242 with any future expiry date and any CVC.",
      "Do I need an account to order? Yes, orders are placed from an account so you can track them later. While this demo store has test sign-in turned on, the sign-in page also offers a one-click demo account or guest sign-in (demo only) that needs no email.",
      "Where do I find my order number? It starts with SL- and is shown on the confirmation page right after you pay. Shoplane doesn't send order emails. If you were signed in, every order is listed in your account. You can also try tracking with the sample order SL-000001 and sample@example.com.",
      "How do I contact support? Shoplane is a demo store with no support team, and no real orders are shipped or charged.",
      "When is shipping free? Standard delivery is free on orders over $50. Express delivery is a flat fee.",
    ],
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    body: [
      "We store your account details, cart and orders so the store can work. Card details are entered on Stripe's page and never reach our servers.",
      "Your orders are only visible to you when signed in, or to anyone who has both the order number and the email used at checkout.",
    ],
  },
  {
    slug: "e-waste",
    title: "E-waste Policy",
    body: [
      "Electronics should never go in household waste. Take old devices, batteries and chargers to a certified e-waste recycler near you.",
    ],
  },
  {
    slug: "returns",
    title: "Cancellation & Return Policy",
    body: [
      "Unpaid orders can be cancelled from the payment page by choosing to go back; the items return to stock immediately.",
      "Because this is a test store, there are no real refunds or returns to process.",
    ],
  },
] as const;
