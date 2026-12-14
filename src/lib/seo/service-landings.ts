export const serviceLandingPages = {
  "buy-airtime-online-ghana": {
    "title": "Buy airtime online in Ghana",
    "description": "Top up a mobile number using the available airtime options. Check the operator, recipient and amount before authorizing payment.",
    "guide": "Compare available airtime options and confirm the recipient number before placing a top-up.",
    "question": "How do I avoid sending airtime to the wrong number?",
    "answer": "Review the recipient number and selected network on the order confirmation screen before you pay.",
    "href": "/dashboard"
  },
  "instant-airtime-top-up-ghana": {
    "title": "Mobile airtime top-up in Ghana",
    "description": "Choose an airtime top-up and review the amount and network before paying. Delivery times depend on operator availability.",
    "guide": "Use your order history to check delivery rather than submitting another order while the first is pending.",
    "question": "What if my airtime top-up is pending?",
    "answer": "Check the transaction status in your dashboard and contact support if it remains unresolved.",
    "href": "/dashboard"
  },
  "cheap-mobile-data-ghana": {
    "title": "Compare mobile data bundles in Ghana",
    "description": "Compare available data bundle sizes, prices and validity periods for your network.",
    "guide": "Choose a data bundle based on your usage, network and the listed validity period rather than price alone.",
    "question": "What should I compare before buying a data bundle?",
    "answer": "Check the total data allowance, validity period, network, price and recipient number.",
    "href": "/dashboard/data"
  },
  "buy-mtn-data-bundle-online-ghana": {
    "title": "Buy MTN data bundles online in Ghana",
    "description": "Review available MTN data bundles, choose the allowance that suits your needs and confirm the receiving number.",
    "guide": "Check that your number is eligible for the specific MTN bundle you select.",
    "question": "Can I buy a bundle for another MTN number?",
    "answer": "Check the recipient and eligibility requirements shown in the dashboard before completing your order.",
    "href": "/dashboard/data"
  },
  "vodafone-airtime-recharge-ghana": {
    "title": "Telecel airtime recharge in Ghana",
    "description": "Find the available airtime options for Telecel, formerly Vodafone Ghana, and confirm the receiving number.",
    "guide": "Use the network name shown in the dashboard when selecting the service.",
    "question": "Which network should I select for a former Vodafone number?",
    "answer": "Check the recipient's current network and use the corresponding option shown in the dashboard.",
    "href": "/dashboard"
  },
  "airtel-tigo-data-bundle-ghana": {
    "title": "AT data bundles in Ghana",
    "description": "Browse available AT (formerly AirtelTigo) bundles and compare prices, allowances and validity periods.",
    "guide": "Confirm the network before ordering; a phone number prefix alone may not identify its current operator.",
    "question": "What if I am unsure which network the recipient uses?",
    "answer": "Ask the recipient to confirm their current operator before completing a purchase.",
    "href": "/dashboard/data"
  },
  "fast-data-bundle-purchase-ghana": {
    "title": "Order mobile data bundles online",
    "description": "Choose a network and bundle in the dashboard, review the order details and monitor its status after payment.",
    "guide": "Delivery depends on the network and provider. Avoid placing duplicate orders when delivery is pending.",
    "question": "How can I track a data bundle order?",
    "answer": "Open your transaction history and check the order status or contact support with the reference.",
    "href": "/dashboard/data"
  },
  "buy-usa-phone-number-online": {
    "title": "US phone number and eSIM options",
    "description": "Explore the US number or eSIM products listed in the dashboard. Review compatibility, coverage and service limitations.",
    "guide": "Confirm your device supports eSIM when purchasing an eSIM product and review applicable activation instructions.",
    "question": "What should I check before purchasing an eSIM?",
    "answer": "Confirm device compatibility, coverage, activation steps and the product's terms.",
    "href": "/dashboard/esim"
  },
  "virtual-phone-number-for-verification": {
    "title": "Virtual numbers for authorized verification",
    "description": "Review temporary number availability for legitimate, authorized verification use. Platform restrictions and terms may apply.",
    "guide": "Check the service's supported platforms and rules before renting a number.",
    "question": "Are temporary numbers accepted everywhere?",
    "answer": "No. Acceptance varies by platform, provider and use case; check the relevant terms before purchasing.",
    "href": "/dashboard/verification"
  },
  "buy-residential-proxies-africa": {
    "title": "Residential proxy options",
    "description": "Review listed residential proxy plans for authorized network and business use. Compare availability, regions and plan terms.",
    "guide": "Use proxies only for lawful activities and comply with website and provider policies.",
    "question": "What should I compare when selecting a proxy plan?",
    "answer": "Check geographic availability, traffic limits, pricing, authentication requirements and acceptable-use terms.",
    "href": "/dashboard/proxies"
  },
  "cheap-rotating-proxies-usa": {
    "title": "Rotating proxy plans",
    "description": "Review available proxy products, traffic allowances and region settings for legitimate authorized use.",
    "guide": "Confirm the requested location, rotation behavior and usage limits in the product details.",
    "question": "What is a rotating proxy plan?",
    "answer": "A rotating proxy can change the assigned IP address over time or between connections; exact behavior depends on the plan.",
    "href": "/dashboard/proxies"
  },
  "buy-amazon-gift-card-usa": {
    "title": "Amazon gift card options",
    "description": "Explore listed digital gift cards and check the redemption region, face value and delivery terms before buying.",
    "guide": "Gift card region and account compatibility matter. Verify these details before purchase.",
    "question": "Can a gift card be redeemed in every country?",
    "answer": "No. Redemption can be limited to specific stores, accounts or regions; review the listed terms.",
    "href": "/dashboard/giftcards"
  },
  "pay-electricity-bill-online-ghana": {
    "title": "Electricity bill payment options in Ghana",
    "description": "Review available electricity payment services and confirm the biller and account or meter details before paying.",
    "guide": "Keep the transaction reference and verify the payment status in your dashboard.",
    "question": "What details do I need to check before paying a bill?",
    "answer": "Confirm the biller, account or meter number, payment amount and any displayed fees.",
    "href": "/dashboard/bills"
  },
  "dstv-subscription-payment-online-ghana": {
    "title": "DStv subscription payment options",
    "description": "Review available television subscription payment services, check account details and confirm the amount before proceeding.",
    "guide": "Check the account identifier and subscription details carefully; available billers and plans may change.",
    "question": "How can I confirm my subscription payment?",
    "answer": "Review the order status and transaction reference, then check your subscription account or contact support.",
    "href": "/dashboard/bills"
  }
} as const;

export type ServiceLandingSlug = keyof typeof serviceLandingPages;
export const serviceLandingSlugs = Object.keys(serviceLandingPages) as ServiceLandingSlug[];
export function isServiceLandingSlug(slug: string): slug is ServiceLandingSlug {
  return Object.prototype.hasOwnProperty.call(serviceLandingPages, slug);
}
