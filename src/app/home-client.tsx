"use client";

import { publicFaqs } from "@/lib/public-faqs";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Wifi, CreditCard, GraduationCap, PhoneCall, Store, ShieldCheck, PackageSearch, Users, SlidersHorizontal, Check, Plus, Headphones, Wallet, type LucideIcon } from "lucide-react";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
import { TestimonialCarousel } from "@/components/marketing/testimonial-carousel";
import { useHomepageMedia, type HomepageMediaItem } from "@/hooks/use-homepage-media";
import { useServiceStatus } from "@/hooks/use-service-status";

type Service = { id: string; title: string; description: string; href: string; label: string; icon: string; is_active?: boolean };
type Faq = { id: string; question: string; answer: string; is_active?: boolean };
type Testimonial = { id: string; quote: string; name: string; role: string; brand: string; is_active?: boolean };
const icons: Record<string, LucideIcon> = { Wifi, CreditCard, GraduationCap, PhoneCall, Store, ShieldCheck, Wallet };
const serviceKeys: Record<string, string> = { "/dashboard/data": "data", "/dashboard/bills": "bills", "/dashboard/verification": "verification", "/dashboard/result-checkers": "result_checker" };
const defaults: Service[] = [
  { id: "data", title: "Data for whatever’s next.", description: "A catch-up, a class, a favourite playlist. Find a bundle for your network and make room for more.", href: "/dashboard/data", label: "Explore data bundles", icon: "Wifi" },
  { id: "bills", title: "One less thing on your list.", description: "Take care of electricity, TV, and other available bills from your account.", href: "/dashboard/bills", label: "Explore bill payments", icon: "CreditCard" },
  { id: "results", title: "Your next chapter awaits.", description: "Find available exam result-checker vouchers and keep the details in one place.", href: "/dashboard/result-checkers", label: "Explore result checkers", icon: "GraduationCap" },
  { id: "verification", title: "A number when you need one.", description: "Browse supported temporary numbers for your online verification needs.", href: "/dashboard/verification", label: "Explore foreign numbers", icon: "PhoneCall" },
  { id: "reseller", title: "Make connection your business.", description: "Explore the reseller programme and tools to help manage your data sales.", href: "/dashboard/reseller", label: "Explore reseller tools", icon: "Store" },
];

const networks = [
  { name: "MTN", image: "/mtn-ghana-logo.png", key: "mtn_logo" },
  { name: "Telecel", image: "/telecel-ghana-logo.jpg", key: "telecel_logo" },
  { name: "AirtelTigo", image: "/airteltigo-ghana-logo.png", key: "airteltigo_logo" },
];
function safePath(value: string) { return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && Array.from(value).every(character => character.charCodeAt(0) > 32 && character.charCodeAt(0) !== 92); }
function source(item?: HomepageMediaItem) {
  const value = item?.file_url || item?.public_url || item?.storage_path || "";
  return /^(?:https?:\/\/|\/(?!\/))/.test(value) ? value : "";
}
export default function HomeClient({ initialMedia }: { initialMedia: HomepageMediaItem[] }) {
  const { media } = useHomepageMedia({ initialData: initialMedia });
  const { isEnabled, isComingSoon, isMaintenance } = useServiceStatus();
  const [services, setServices] = useState<Service[]>(defaults);
  const [faqs, setFaqs] = useState<Faq[]>(publicFaqs);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    const read = async (path: string, key: string, apply: (value: any[]) => void) => {
      try { const response = await fetch(path, { signal: controller.signal }); const data = await response.json(); if (response.ok && data.success && Array.isArray(data[key]) && data[key].length) apply(data[key].filter((item: { is_active?: boolean }) => item.is_active !== false)); } catch { return; }
    };
    void Promise.all([
      read("/api/homepage/services", "services", value => setServices(value.filter(item => safePath(item.href)))),
      read("/api/homepage/faqs", "faqs", setFaqs),
      read("/api/homepage/testimonials", "testimonials", setTestimonials),
    ]);
    return () => controller.abort();
  }, []);
  const heroMedia = media.find(item => item.is_active && ["hero_background", "hero_background_video", "hero_background_image", "hero_overlay_video"].includes(item.slot_key || item.section_key || ""));
  const heroSource = source(heroMedia) || "/images/topchart-way.jpg";
  const accountSource = source(media.find(item => item.is_active && ["developer_community_image", "section_bg_1"].includes(item.slot_key || item.section_key || ""))) || "/images/technical-partnership.jpg";
  const availableServices = services.filter(service => isEnabled(serviceKeys[service.href] || service.id));
  return <div className="home-premium"><Header /><main>
    <section className="hp-hero hp-container"><div className="hp-hero-copy"><p className="hp-kicker"><span />MADE FOR YOUR EVERYDAY</p><h1>Life moves.<br /><span>Stay connected.</span></h1><p className="hp-hero-description">Chats that run late. Plans that can’t wait. Keep your everyday connected.</p><p className="hp-hero-context">Data bundles, bills, and digital essentials.<br className="hidden sm:block" /> All on Topchart.</p><div className="hp-actions"><Button asChild size="lg"><Link href="/checkout">Buy data</Link></Button><Button asChild variant="outline" size="lg"><Link href="/register">Create your account</Link></Button></div><Link href="/track" className="hp-track"><PackageSearch size={18} />Already ordered? Track your purchase</Link><div className="hp-networks"><p>YOUR NETWORK. YOUR CONNECTION.</p><div>{networks.map(network => { const custom = media.find(item => item.is_active && [network.key, "network_" + network.key].includes(item.slot_key || item.section_key || "")); return <span key={network.key}><Image src={source(custom) || network.image} alt="" width={30} height={30} unoptimized /><strong>{network.name}</strong></span>; })}</div></div></div><div className="hp-hero-visual"><div className="hp-photo-frame">{heroMedia?.media_type === "video" || heroMedia?.asset_type === "video" ? <video src={heroSource} autoPlay muted loop playsInline poster="/images/topchart-way.jpg" /> : <Image src={heroSource} alt={heroMedia?.alt_text || "A woman enjoying music and staying connected on her phone"} fill priority sizes="(max-width: 767px) 100vw, 48vw" unoptimized />}<div className="hp-photo-caption"><span>Less interruption.</span><strong>More living.</strong></div></div><div className="hp-photo-sticker" aria-hidden="true"><Headphones size={24} /><span>Keep your<br /><strong>day playing.</strong></span></div><div className="hp-photo-note"><Wifi size={20} /><span>A little data.<br /><strong>A world of possibilities.</strong></span></div><span className="hp-photo-line" aria-hidden="true" /></div></section>
    <section className="hp-services" id="services"><div className="hp-container"><div className="hp-section-heading"><div><p className="hp-kicker">THE EVERYDAY, SIMPLIFIED</p><h2>Small tasks.<br /><span>More possibilities.</span></h2></div><p>Less time sorting the essentials.<br />More time for what matters to you.</p></div><div className={`hp-service-grid ${availableServices.length < 4 ? "hp-service-grid-compact" : ""}`}>{!availableServices.length && <p className="hp-services-empty">Services are temporarily unavailable.<Link href="/support">Get help</Link></p>}{availableServices.map((service, index) => { const Icon = icons[service.icon] || Wifi; const key = serviceKeys[service.href] || service.id; const paused = isMaintenance(key), coming = isComingSoon(key); return <Link href={service.href} key={service.id} className={`hp-service ${index === 0 ? "hp-service-featured" : ""}`}><span className="hp-service-icon"><Icon size={27} strokeWidth={1.6} /></span>{(coming || paused) && <span className="hp-service-status">{paused ? "Under maintenance" : "Coming soon"}</span>}<h3>{service.title}</h3><p>{service.description}</p><span className="hp-service-link">{service.label}</span>{index === 0 && <div className="hp-data-art" aria-hidden="true"><div /><Wifi size={68} strokeWidth={1} /><span>Stay in your flow.</span></div>}</Link>; })}</div></div></section>
    <section className="hp-how hp-container"><div className="hp-section-heading"><div><p className="hp-kicker">FROM HERE TO CONNECTED</p><h2>A few moments.<br /><span>Then back to your day.</span></h2></div><p>You stay in control of the details.<br />We keep the steps straightforward.</p></div><div className="hp-steps">{[
      { Icon: Wifi, title: "Find your fit.", text: "Choose a service and compare the plans available for your network." },
      { Icon: SlidersHorizontal, title: "Make it yours.", text: "Add the recipient, check the details, and review the price before you pay." },
      { Icon: PackageSearch, title: "Follow it through.", text: "Keep your reference and check progress from payment to delivery." },
    ].map(({ Icon, title, text }) => <article key={title}><span><Icon size={25} strokeWidth={1.6} /></span><h3>{title}</h3><p>{text}</p></article>)}</div></section>
    <section className="hp-account hp-container"><div className="hp-account-photo"><Image src={accountSource} alt="Taking a moment to enjoy music on a phone" fill sizes="(max-width: 767px) 100vw, 45vw" unoptimized /><span><span>For a day that’s</span><strong>more you.</strong></span></div><div className="hp-account-copy"><p className="hp-kicker">YOUR ACCOUNT. YOUR WAY.</p><h2>Good connections.<br /><span>Better control.</span></h2><p>Keep your essentials close and your account in your hands. A few useful tools make the everyday feel easier.</p><ul>{[
      [Users, "Save your people", "Keep recipients handy for the next time you buy."],
      [Wallet, "Spend on your terms", "Set purchase limits and review your activity."],
      [ShieldCheck, "Make protection personal", "Manage verification methods and signed-in devices."],
    ].map(([Icon, title, text]) => { const Symbol = Icon as LucideIcon; return <li key={String(title)}><Symbol size={22} strokeWidth={1.7} /><div><h3>{String(title)}</h3><p>{String(text)}</p></div></li>; })}</ul><Button asChild><Link href="/register">Make yourself at home</Link></Button></div></section>
    {testimonials.length > 0 && <section className="hp-testimonials hp-container"><div className="hp-section-heading"><div><p className="hp-kicker">FROM OUR COMMUNITY</p><h2>Connections that count.</h2></div></div><TestimonialCarousel items={testimonials} /></section>}
    <section className="hp-faq hp-container"><div><p className="hp-kicker">A LITTLE CLARITY</p><h2>Good questions.<br /><span>Clear answers.</span></h2><p>Need something else? We’re here to help you find your next step.</p><Link href="/support" className="hp-support-link"><Headphones size={19} />Visit the support centre</Link></div><div className="hp-faq-list">{faqs.slice(0, 5).map(faq => <details key={faq.id}><summary>{faq.question}<Plus size={20} aria-hidden="true" /></summary><p>{faq.answer}</p></details>)}</div></section>
    <section className="hp-closing hp-container"><div><p className="hp-kicker">HERE’S TO WHAT’S NEXT</p><h2>Your next connection<br />starts right here.</h2><p>More conversations. More possibilities. More of your day.</p><Button asChild size="lg"><Link href="/checkout">Find your next bundle</Link></Button><span><Check size={15} />You can shop without an account.</span></div><div className="hp-closing-art" aria-hidden="true"><div /><div /><Wifi size={74} strokeWidth={1.3} /></div></section>
  </main><Footer /></div>;
}
