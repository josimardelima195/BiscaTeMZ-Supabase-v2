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
import "./install.css";
export const viewport = {themeColor:"#066b50"};
export const metadata: Metadata = { metadataBase:new URL("https://djobaja.vercel.app"),manifest:"/manifest.webmanifest",icons:{icon:{url:"/dj-64.png",sizes:"64x64",type:"image/png"},apple:"/dj-192.png"},appleWebApp:{capable:true,title:"DjobaJá",statusBarStyle:"default"},title:"DjobaJá", description: "Serviços confiáveis em Moçambique · DjobaJá" };
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="pt-MZ"><head><script src="/install.js" defer/></head><body>{children}<Renewal/><ContactReturn/></body></html>; }
