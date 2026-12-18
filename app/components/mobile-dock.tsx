"use client";
import type { ReactNode } from "react";
type Active="home"|"explore"|"requests"|"messages"|"account"|"balance";
const icons:Record<string,ReactNode>={
 home:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg>,
 explore:<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>,
 requests:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v3h3v15H4V6h3z"/><path d="M9 3h6v5H9zM8 13h8M8 17h6"/></svg>,
 messages:<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v13H9l-5 4z"/><path d="M8 9h8M8 13h5"/></svg>,
 account:<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>,
 balance:<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M7 3h10M15 15h2"/></svg>
};
const items:[Active,string,string,string][]=[
 ["home","/","Início","home"],["explore","/#prestadores","Explorar","explore"],["requests","/pedidos","Pedidos","requests"],["messages","/conversas","Conversas","messages"],["account","/conta","Conta","account"]
];
export default function MobileDock({active}:{active:Active}){
 return <nav className="mobile-dock" aria-label="Navegação principal">{items.map(([key,href,label,icon])=><a key={key} className={active===key?"dock-active":""} href={href}><span className="dock-icon">{icons[icon]}</span><small>{label}</small></a>)}</nav>;
}
