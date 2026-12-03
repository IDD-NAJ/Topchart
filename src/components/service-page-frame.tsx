import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { Wifi, CreditCard, GraduationCap, PhoneCall, Store, Check, PackageSearch } from "lucide-react";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
export function ServicePageFrame({ children }: { children: ReactNode }) {
  return <div className="service-page-frame"><Header /><main>{children}</main><Footer /></div>;
}
export function ServiceHero({ title, description, category, href, kind = "data", network }: { title: string; description: string; category: string; href: string; kind?: string; network?: string }) {
  const Icon = kind === "bills" ? CreditCard : kind === "results" ? GraduationCap : kind === "numbers" ? PhoneCall : kind === "reseller" ? Store : Wifi;
  const logo = network === "MTN" ? "/mtn-ghana-logo.png" : network === "Telecel" ? "/telecel-ghana-logo.jpg" : network === "AirtelTigo" ? "/airteltigo-ghana-logo.png" : null;
  return <section className="service-hero"><div><p className="hp-kicker">{category}</p><h1>{title}<span>For your everyday.</span></h1><p className="service-hero-description">{description}</p><div className="service-hero-actions"><Button asChild size="lg"><Link href={href}>{kind === "data" ? "Explore data bundles" : kind === "bills" ? "Explore bill payments" : kind === "reseller" ? "Explore reseller tools" : kind === "numbers" ? "Explore available numbers" : "Explore result checkers"}</Link></Button><Button variant="outline" asChild size="lg"><Link href="/support">Get help choosing</Link></Button></div><ul><li><Check size={17} />Review current availability and prices.</li><li><PackageSearch size={17} />Keep your reference to follow your order.</li></ul></div><div className="service-hero-visual" aria-hidden="true"><span className="service-visual-orbit" /><div className="service-visual-tile">{logo ? <Image src={logo} alt="" width={100} height={100} /> : <Icon size={66} strokeWidth={1.25} />}</div><div className="service-visual-caption"><span>{network || category.toLowerCase()}</span><strong>A little simpler.<br />A lot more connected.</strong></div></div></section>;
}
