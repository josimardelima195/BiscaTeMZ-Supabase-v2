"use client";

import { FormEvent, useEffect, useState } from "react";
import { browserSupabase } from "@/lib/supabase";
import { wordCount } from "@/lib/registration";
import { getPreciseLocation } from "@/lib/location";

const supabase = browserSupabase();

type Profile = { full_name: string; phone: string | null; photo_url: string | null; role: "client" | "provider" | "admin"; city: string | null };
type Provider = { is_company?:boolean; category: string; bio: string; province: string; district: string; latitude: number | null; longitude: number | null; starting_price: number; years_experience: number; verification: string };

async function authFetch(url: string, init: RequestInit = {}) {
  const token = (await supabase.auth.getSession()).data.session?.access_token ?? "";
  return fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
}

function SubscriptionPanel(){
 const [data,setData]=useState<any>(null),[method,setMethod]=useState("mpesa"),[sender,setSender]=useState(""),[reference,setReference]=useState(""),[proof,setProof]=useState<File|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const load=async()=>{const r=await authFetch("/api/subscriptions/me");const j=await r.json();if(r.ok){setData(j);setMethod(j.payment_settings?.mpesa_number?"mpesa":j.payment_settings?.emola_number?"emola":"nib")}else setMessage(j.error??"Não foi possível carregar a assinatura.");};
 useEffect(()=>{void load().catch(()=>setMessage("Falha de ligação. Recarregue a página."))},[]);
 async function submit(e:FormEvent){e.preventDefault();if(!proof){setMessage("Seleccione o comprovativo do pagamento.");return;}if(data.preview){setMessage("Simulação concluída. Nenhum ficheiro foi enviado e não houve cobrança.");setData({...data,payments:[{id:"preview",status:"pending",amount:price,payment_method:method,submitted_at:new Date().toISOString()}]});return}setBusy(true);setMessage("");try{const fd=new FormData();fd.set("method",method);fd.set("sender_name",sender);fd.set("transaction_reference",reference);fd.set("proof",proof);const r=await authFetch("/api/subscriptions/payments",{method:"POST",body:fd});const j=await r.json();setBusy(false);setMessage(r.ok?"Comprovativo enviado. Aguarde a validação administrativa.":j.error??"Não foi possível enviar.");if(r.ok){setProof(null);setReference("");await load();window.dispatchEvent(new Event("focus"));}}catch{setMessage("Falha de ligação. Consulte o histórico antes de reenviar.");}finally{setBusy(false)}}
 if(!data&&message)return <section className="dj-info">{message}</section>;
 if(!data)return <section id="plan-panel" className="form-card"><p className="eyebrow">ASSINATURA DJOBA MZ</p><h2>A carregar a sua assinatura…</h2>{message&&<p>{message}</p>}</section>;
 const {subscription:sub,price,payment_settings:settings}=data;
 if(!sub||price==null)return <section id="plan-panel" className="dj-info">Plano indisponível. Contacte a administração antes de pagar.</section>;
 const pending=data.payments?.some((p:any)=>p.status==="pending");
 const bank=settings.bank_nib&&settings.bank_nib!=="72848348494949";
 const expiry=sub.current_period_end||sub.trial_ends_at;
 const days=expiry?Math.max(0,Math.ceil((new Date(expiry).getTime()-Date.now())/86400000)):0;
 const money=(n:number)=>Number(n).toLocaleString("pt-MZ",{maximumFractionDigits:2});
 const date=(v:string)=>v?new Date(v).toLocaleString("pt-MZ",{timeZone:"Africa/Maputo",dateStyle:"medium"}):"—";
 return <section id="plan-panel" className="form-card subscription-panel">{data.preview&&<p role="status" style={{color:"#982331",fontWeight:700}}>Simulação · Não transfira dinheiro. A sua assinatura real mantém-se inalterada.</p>}<div className="dj-plan">
 <small>DJOBA MZ  /  {data.category}</small><h2>Mensalidade</h2>
 <strong>{money(price)} MT <small>/ 30 dias</small></strong>
 <p>{days===0&&!sub.admin_suspended?"Mensalidade vencida":sub.status==="trial"?"Primeiro mês grátis":sub.status==="active"?"Plano activo":sub.status==="past_due"?"Em tolerância":"Perfil suspenso"} · {date(expiry)}</p>
 {days>0&&["active","trial"].includes(sub.status)&&<><progress max={30} value={Math.max(0,30-days)}/><b>{days===1?"Falta 1 dia":"Faltam "+days+" dias"} {sub.status==="trial"?"para a primeira mensalidade":"para renovar"}</b></>}
 {sub.status==="past_due"&&<b>Tolerância até {date(sub.grace_ends_at)}</b>}
 </div>
 <div className="dj-views">Visitas ao perfil este mês <b>{data.monthlyViews??"—"}</b></div>
 {pending?<div className="dj-info">Comprovativo em análise. Aguarde a confirmação antes de voltar a pagar.</div>:sub.admin_suspended?<p>Contacte a administração.</p>:Date.parse(sub.trial_ends_at)>Date.now()?<p>Os 30 dias grátis contam desde o cadastro. A primeira mensalidade vence a {date(sub.trial_ends_at)}.</p>:!settings.mpesa_number&&!settings.emola_number&&!bank?<p>Pagamentos indisponíveis. Aguarde os dados oficiais da administração.</p>:<>
 <h3>Escolha como pagar</h3><p className="dj-hint">{data.preview?"Escolha um método e teste com dados fictícios. O ficheiro fica no seu dispositivo.":<>Transfira {money(price)} MT para uma das contas abaixo. Depois, envie o comprovativo para confirmação manual.</>}</p><div className="subscription-methods">
 {settings.mpesa_number&&<article><b>M-Pesa</b><strong>{settings.mpesa_number}</strong><small>{settings.mpesa_recipient}</small></article>}
 {settings.emola_number&&<article><b>e-Mola</b><strong>{settings.emola_number}</strong><small>{settings.emola_recipient}</small></article>}
 {bank?<article><b>Transferência bancária</b><strong>NIB: {settings.bank_nib}</strong><small>{settings.bank_name} · {settings.bank_account_name}</small></article>:null}
 </div>{settings.payment_instructions&&<p className="privacy-note">{settings.payment_instructions}</p>}
 <form onSubmit={submit} className="subscription-proof-form"><h3>Enviar comprovativo</h3><label>Método de pagamento<select value={method} onChange={e=>setMethod(e.target.value)}>{settings.mpesa_number&&<option value="mpesa">M-Pesa</option>}{settings.emola_number&&<option value="emola">e-Mola</option>}{bank&&<option value="nib">Transferência por NIB</option>}</select></label><label>Nome do remetente<input required minLength={2} maxLength={120} value={sender} onChange={e=>setSender(e.target.value)} placeholder="Nome que aparece na transacção"/></label><label>Referência da transacção<input required minLength={3} maxLength={120} value={reference} onChange={e=>setReference(e.target.value)} placeholder="ID ou referência do pagamento"/></label><label className="upload">Comprovativo (imagem ou PDF, até 8 MB)<input required type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e=>setProof(e.target.files?.[0]??null)}/>{proof&&<small>{proof.name}</small>}</label><button className="primary" disabled={busy}>{busy?"A enviar…":data.preview?"Simular envio":"Enviar comprovativo"}</button></form></>}
 {message&&<p className="account-message" role="status">{message}</p>}
 <h3>Histórico de pagamentos</h3>{data.payments?.length?data.payments.map((p:any)=><article className="subscription-history" key={p.id}><span>{date(p.submitted_at)} · {p.payment_method.toUpperCase()}</span><b>{money(p.amount)} MT</b><strong>{p.status==="approved"?"Aprovado":p.status==="rejected"?"Rejeitado":"Pendente"}</strong>{p.rejection_reason&&<small>Motivo: {p.rejection_reason}</small>}</article>):<p className="privacy-note">Ainda não existem pagamentos submetidos.</p>}
 </section>;
}

export default function AccountPage() {
  const [tab,setTab]=useState("perfil")
  useEffect(()=>{
    const sync=()=>{setTab(["perfil","trabalho","receber","assinatura","portfolio","seguranca","saldo"].includes(location.hash.slice(1))?location.hash.slice(1):"perfil");setMessage("");window.scrollTo(0,0)}
    sync();window.addEventListener("hashchange",sync)
    return ()=>window.removeEventListener("hashchange",sync)
  },[])
  const [profile, setProfile] = useState<Profile | null>(null);
  const [portfolio, setPortfolio] = useState<any[]>([]);
  const [portfolioFile, setPortfolioFile] = useState<File | null>(null);
  const [portfolioCaption, setPortfolioCaption] = useState("");
  const [provider, setProvider] = useState<Provider | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [photo, setPhoto] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { (async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { window.location.href = "/"; return; }
    const response = await authFetch("/api/account/profile");
    const data = await response.json();
    if (!response.ok) { setMessage(data.error ?? "Não foi possível carregar a conta."); return; }
    setProfile(data.profile); setProvider(data.provider); setPortfolio(data.portfolio ?? []);
    setForm({ ...data.profile, ...(data.provider ?? {}) });
  })(); }, []);

  const update = (key: string, value: string) => setForm(current => ({ ...current, [key]: value }));
  const useLocation = async () => { try { const position=await getPreciseLocation({maxAccuracyMeters:150,timeoutMs:10000}); update("latitude",String(position.latitude)); update("longitude",String(position.longitude)); update("location_accuracy_meters",String(position.accuracy)); setMessage("GPS confirmado com precisão de ±"+Math.round(position.accuracy)+" metros. Guarde as alterações para actualizar o perfil público."); } catch(error) { update("latitude",""); update("longitude",""); update("location_accuracy_meters",""); setMessage(error instanceof Error?error.message:"Não foi possível obter uma posição GPS precisa."); } };

  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    const formData = new FormData();
    formData.set("data", JSON.stringify(Object.fromEntries(Object.entries(form).filter(([key])=>
      (tab==="perfil"?["full_name","phone","city"]:tab==="receber"?["mpesa_number","emola_number","bank_name","bank_account","bank_nib"]:["category","bio","services_offered","province","district","latitude","longitude","location_accuracy_meters","years_experience","available","public_contact_enabled","working_hours","availability_note"]).includes(key)
    )))); if (photo && tab==="perfil") formData.set("photo", photo);
    const response = await authFetch("/api/account/profile", { method: "PATCH", body: formData });
    const data = await response.json(); setBusy(false); setMessage(response.ok ? (data.locationWarning ?? "Dados atualizados com sucesso.") : (data.error ?? "Não foi possível guardar as alterações."));
    if (response.ok) { setPhoto(null); const fresh = await authFetch("/api/account/profile"); const next = await fresh.json(); setProfile(next.profile); setProvider(next.provider); setPortfolio(next.portfolio ?? []); setForm({ ...next.profile, ...(next.provider ?? {}) }); }
  }

  async function logout(){await supabase.auth.signOut();window.location.href="/";}
  if (!profile) return <main className="account-page"><section className="account-shell"><p>{message || "A carregar a sua conta…"}</p></section></main>;
  const isProvider = profile.role === "provider" || Boolean(provider);
  const tabs=isProvider?[["perfil","Conta"],["trabalho",provider?.is_company?"Empresa":"Serviços"],["portfolio","Portfólio"],["assinatura","Mensalidade"],["saldo","Saldo"],["seguranca","Segurança"]]:[["perfil","Conta"],["seguranca","Segurança"]]
  const active=tabs.some(([id])=>id===tab)||isProvider&&tab==="receber"?tab:"perfil"
  return <main className="account-page"><header className="account-top"><a className="brand" href="/"><b>J</b>Djoba MZ</a><div className="account-actions"><a href="/">Voltar ao início</a><button type="button" className="logout-button" onClick={()=>void logout()}>Sair da conta</button></div></header><section className="account-shell"><div className="account-heading"><div className="account-avatar">{profile.photo_url ? <img src={profile.photo_url} alt="Foto de perfil" /> : <span>{profile.full_name?.charAt(0).toUpperCase()}</span>}</div><div><p className="eyebrow">A MINHA CONTA</p><h1>{profile.full_name}</h1><span>{isProvider ? provider?.is_company?"Empresa":"Prestador" : "Conta de cliente"} · sessão ativa</span></div></div><nav className="my-sections" aria-label="A minha conta">{tabs.map(([id,title])=><a key={id} aria-current={active===id||active==="receber"&&id==="saldo"?"page":undefined} href={id==="saldo"?"/saldo":"#"+id}>{title}</a>)}</nav>
  {active==="assinatura"&&<SubscriptionPanel/>}
  {active==="saldo"&&<a href="/saldo">Consultar saldo</a>}
  {active==="portfolio"&&<section className="form-card"><div className="portfolio-box"><p className="eyebrow">PORTFÓLIO DE TRABALHOS</p><h3>Mostre trabalhos reais aos clientes</h3><p className="privacy-note">Use apenas fotografias suas ou autorizadas. Não são usadas imagens aleatórias da internet.</p><label className="upload">Foto do trabalho<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setPortfolioFile(e.target.files?.[0] ?? null)} /></label><input className="portfolio-caption" placeholder="Legenda opcional, por exemplo: instalação elétrica" value={portfolioCaption} onChange={e=>setPortfolioCaption(e.target.value)} /><button type="button" className="location-consent" onClick={async()=>{if(!portfolioFile)return;const fd=new FormData();fd.set("photo",portfolioFile);fd.set("caption",portfolioCaption);const r=await authFetch("/api/account/portfolio",{method:"POST",body:fd});const j=await r.json();setMessage(r.ok?"Foto adicionada ao portfólio.":j.error??"Não foi possível adicionar a foto.");if(r.ok){setPortfolio(current=>[j.item,...current]);setPortfolioFile(null);setPortfolioCaption("")}}}>Adicionar foto</button><div className="portfolio-grid">{portfolio.map(item=><figure key={item.id}><img src={item.url} alt={item.caption || "Trabalho do prestador"}/><figcaption>{item.caption || "Trabalho realizado"}<button type="button" onClick={async()=>{const r=await authFetch("/api/account/portfolio",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:item.id})});if(r.ok)setPortfolio(current=>current.filter(x=>x.id!==item.id));}}>×</button></figcaption></figure>)}</div></div>{message&&<p role="status">{message}</p>}</section>}
  {["perfil","trabalho","receber"].includes(active)&&<form key={active} onSubmit={save} className="account-form">
  {active==="receber"&&<><a href="/saldo">← Voltar ao saldo</a><div className="payout-fields"><p className="eyebrow">RECEBIMENTOS DO PRESTADOR</p><p className="privacy-note">Estes dados ficam protegidos e só são usados pela administração para processar o pagamento do serviço.</p><label>M-Pesa<input inputMode="numeric" placeholder="Número M-Pesa" value={form.mpesa_number ?? ""} onChange={e => update("mpesa_number", e.target.value)} /></label><label>e-Mola<input inputMode="numeric" placeholder="Número e-Mola" value={form.emola_number ?? ""} onChange={e => update("emola_number", e.target.value)} /></label><label>Banco<input placeholder="Nome do banco" value={form.bank_name ?? ""} onChange={e => update("bank_name", e.target.value)} /></label><label>Conta bancária<input placeholder="Número da conta" value={form.bank_account ?? ""} onChange={e => update("bank_account", e.target.value)} /></label><label>NIB<input placeholder="NIB" value={form.bank_nib ?? ""} onChange={e => update("bank_nib", e.target.value)} /></label></div></>}
  {active==="perfil"&&<div className="form-card"><p className="eyebrow">DADOS PESSOAIS</p><h2>Dados de contacto</h2><label>{provider?.is_company?"Nome da empresa":"Nome completo"}<input value={form.full_name ?? ""} minLength={3} required onChange={e => update("full_name", e.target.value)} /></label><label>Contacto<input value={String(form.phone ?? "").replace(/^\+?258/,"")} inputMode="numeric" pattern="[0-9]{9}" maxLength={9} onChange={e => update("phone", e.target.value)} placeholder="9 dígitos" /></label><label>Zona/cidade<input value={form.city ?? ""} onChange={e => update("city", e.target.value)} placeholder="Ex.: Matola" /></label><label className="upload">Mudar foto de perfil<input type="file" accept="image/jpeg,image/png,image/webp" capture="user" onChange={e => setPhoto(e.target.files?.[0] ?? null)} />{photo && <small>{photo.name}</small>}</label></div>}
  {active==="trabalho" && <div className="form-card"><p className="eyebrow">PERFIL PROFISSIONAL</p><h2>{provider?.is_company?"Perfil da empresa":"Os meus serviços"}</h2><label>{provider?.is_company?"Sector":"Profissão"}<input readOnly={provider?.is_company} value={form.category ?? ""} onChange={e => update("category", e.target.value)} /></label><label>Província<input value={form.province ?? ""} onChange={e => update("province", e.target.value)} /></label><label>Distrito<input value={form.district ?? ""} onChange={e => update("district", e.target.value)} /></label><label>Sobre o seu trabalho · {wordCount(form.bio??"")} palavras (mínimo 25)<textarea maxLength={1200} value={form.bio ?? ""} onChange={e => update("bio", e.target.value)} /></label><label>Serviços oferecidos<textarea placeholder="Ex.: reparação, manutenção e diagnóstico" value={form.services_offered ?? ""} onChange={e => update("services_offered", e.target.value)} /></label><label>Horário de atendimento<input placeholder="Ex.: Segunda a sábado · 08:00–17:00" value={form.working_hours ?? ""} onChange={e => update("working_hours", e.target.value)} /></label><label>Disponibilidade<input placeholder="Ex.: Respondo em até 30 minutos" value={form.availability_note ?? ""} onChange={e => update("availability_note", e.target.value)} /></label><label className="availability-toggle"><input type="checkbox" checked={form.available !== "false"} onChange={e => update("available", String(e.target.checked))} /> Estou disponível para novos pedidos</label><label className="availability-toggle"><input type="checkbox" checked={String(form.public_contact_enabled)==="true"} onChange={e => update("public_contact_enabled", String(e.target.checked))} /> Mostrar o meu contacto no perfil público (telefone e WhatsApp)</label><label>Anos de experiência<input type="number" min={0} value={form.years_experience ?? 0} onChange={e => update("years_experience", e.target.value)} /></label><button type="button" className="location-consent" onClick={()=>void useLocation()}>⌖ Actualizar GPS com precisão elevada</button>{form.latitude && <small className="privacy-note">GPS guardado com precisão de ±{Math.round(Number(form.location_accuracy_meters)||0)} m. A localização exacta nunca é mostrada publicamente.</small>}<p className="verification-note">Estado do perfil: <b>{provider?.verification === "approved" ? "Aprovado" : "Em análise"}</b>. O BI permanece protegido e não é editável nesta área.</p></div>}<button className="primary account-save" disabled={busy}>{busy ? "A guardar…" : "Guardar alterações"}</button>{message && <p className="account-message">{message}</p>}</form>}
  {active==="seguranca"&&<section className="form-card"><p className="eyebrow">SEGURANÇA</p><h2>Os seus dados continuam protegidos</h2><p>O BI e os certificados permanecem privados e só podem ser consultados no painel administrativo autorizado. Para alterar a palavra-passe, use o fluxo de recuperação de conta.</p></section>}</section><div className="mobile-dock"><a href="/"><span className="dock-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg></span><small>Início</small></a><a href="/#prestadores"><span className="dock-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg></span><small>Explorar</small></a><a href="/pedidos"><span className="dock-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v3h3v15H4V6h3z"/><path d="M9 3h6v5H9zM8 13h8M8 17h6"/></svg></span><small>Pedidos</small></a><a href="/conversas"><span className="dock-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v13H9l-5 4z"/><path d="M8 9h8M8 13h5"/></svg></span><small>Conversas</small></a><a className="dock-active" href="/conta"><span className="dock-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></span><small>Conta</small></a></div></main>;
}
