import ContactReturn from "./components/contact-return";

import Renewal from "./components/renewal";
import "./globals.css";
import "./djoba.css";
import "./companies.css";
import "./account-sections.css";
import "./home-actions.css";
import "./billing.css";
import "./djobaja.css";
import type { Metadata } from "next";
export const metadata: Metadata = { metadataBase:new URL("https://djobaja.vercel.app"),icons:{icon:"/djobaja.webp"},title:"DjobaJá", description: "Serviços confiáveis em Moçambique · DjobaJá" };
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="pt-MZ"><body>{children}<Renewal/><ContactReturn/></body></html>; }
