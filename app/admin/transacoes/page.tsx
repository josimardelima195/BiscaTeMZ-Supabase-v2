"use client";
import {useEffect,useState} from "react";
import {browserSupabase} from "@/lib/supabase";
const supabase=browserSupabase();
async function api(){const token=(await supabase.auth.getSession()).data.session?.access_token??"";return fetch("/api/admin/payments",{headers:{Authorization:`Bearer ${token}`}})}
export default function Transactions(){
 const [items,setItems]=useState<any[]>([]),[msg,setMsg]=useState("");
 const load=async()=>{const r=await api(),j=await r.json();if(!r.ok){setMsg(j.error??"Acesso recusado.");return;}setItems(j.payments??[]);};
 useEffect(()=>{void load()},[]);
 const total=items.reduce((n,p)=>n+Number(p.gross_amount??0),0);
 const date=(v:string)=>v?new Date(v).toLocaleString("pt-MZ",{timeZone:"Africa/Maputo",dateStyle:"medium"}):"—";
 return <main className="admin"><header><a className="brand" href="/admin"><img className="dj-symbol" src="/djobaja.webp" alt=""/>DjobaJá</a><a href="/admin">Voltar ao admin</a></header><section><p>ADMINISTRAÇÃO · ARQUIVO FINANCEIRO</p><h1>Histórico de pagamentos antigos</h1><div className="payment-notice">O modelo de pagamento individual por serviço foi descontinuado. Esta área é apenas de consulta e preserva registos históricos. Não é possível aprovar, rejeitar ou iniciar transferências a partir daqui.</div><div className="admin-live-summary"><article><strong>{items.length}</strong><span>registos históricos</span></article><article><strong>{total.toLocaleString("pt-MZ")} MT</strong><span>valor histórico registado</span></article></div>{msg&&<p>{msg}</p>}{items.map(p=><article className="admin-card" key={p.id}><div><h2>{p.request?.service??"Serviço"}</h2><p>{p.payer?.full_name??"Cliente"} → {p.provider_profile?.full_name??"Prestador"}</p><p>{date(p.created_at)} · Estado histórico: {p.status}</p><b>{Number(p.gross_amount??0).toLocaleString("pt-MZ")} MT</b></div>{p.proof_url&&<a href={p.proof_url} target="_blank" rel="noreferrer">Consultar comprovativo ↗</a>}</article>)}{!items.length&&!msg&&<p>Nenhum registo histórico disponível.</p>}</section></main>;
}
