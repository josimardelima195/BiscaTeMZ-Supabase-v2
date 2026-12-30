import ContactReturn from "./components/contact-return";

import Renewal from "./components/renewal";
import "./globals.css";
import "./djoba.css";
import "./companies.css";
import "./account-sections.css";
import "./home-actions.css";
import "./billing.css";
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Djoba MZ", description: "Serviços confiáveis em Moçambique · Djoba MZ" };
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="pt-MZ"><body>{children}<Renewal/><ContactReturn/></body></html>; }
