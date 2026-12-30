"use client";

import { FormEvent, useEffect, useState } from "react";
import { browserSupabase } from "@/lib/supabase";
import { prepareWorkPhoto } from "@/lib/registration-files";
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
 const [data,setData]=useState<any>(null),[method,setMethod]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[copied,copy]=useState(false)
 async function load(){
  const r=await authFetch("/api/subscriptions/me",{cache:"no-store"})
  const j=await r.json()
  if(!r.ok){setMessage(j.error);return}
  setData(j)
  setMethod(j.payment_settings?.mpesa_number?"mpesa":j.payment_settings?.emola_number?"emola":"nib")
 }
 useEffect(()=>{void load().catch(()=>setMessage("Falha de ligação. Recarregue a página."))},[])
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(busy||pending)return
  const fd=new FormData(e.currentTarget),file=fd.get("proof")
  if(!(file instanceof File)||!file.size||file.size>4194304){setMessage("Escolha uma imagem ou PDF até 4 MB.");return}
  fd.set("method",method);fd.set("test",String(!!data.preview))
  setBusy(true);setMessage("")
  try{
   const r=await authFetch("/api/subscriptions/payments",{method:"POST",body:fd})
   if(!r.ok){setMessage(r.status===413?"Ficheiro demasiado grande. Escolha uma imagem até 4 MB.":(await r.json()).error);return}
   setMessage(data.preview?"Teste enviado. Consulte Comprovativos na administração.":"Comprovativo enviado para análise.")
   await load()
   window.dispatchEvent(new Event("focus"))
  }catch{setMessage("Verifique a ligação e consulte o histórico antes de reenviar.")}
  finally{setBusy(false)}
 }
 if(!data)return <section className="dj-info">{message||"A carregar a mensalidade…"}</section>
 const {subscription:sub,price,payment_settings:s,preview,payments}=data
 if(!sub||price==null)return <section className="dj-info">Mensalidade indisponível. Contacte a administração.</section>
 const choices=[
  {id:"mpesa",name:"M-Pesa",number:s.mpesa_number,to:s.mpesa_recipient,image:"/mpesa.jpg"},
  {id:"emola",name:"e-Mola",number:s.emola_number,to:s.emola_recipient,image:"/emola.png"},
  {id:"nib",name:s.bank_name||"Banco",number:s.bank_nib,to:s.bank_account_name,image:""}
 ].filter(m=>m.number)
 const choice=choices.find(m=>m.id===method)
 const when=(v:string)=>new Date(v).toLocaleDateString("pt-MZ",{timeZone:"Africa/Maputo",dateStyle:"medium"})
 const expiry=sub.current_period_end||sub.trial_ends_at
 const days=Math.max(0,Math.ceil((Date.parse(expiry)-Date.now())/86400000))
 const trial=Date.parse(sub.trial_ends_at)>Date.now()
 const complete=preview&&payments[0]?.status==="approved"
 const pending=payments.some((p:any)=>p.status==="pending")
 return <section className="bill" id="plan-panel">
 <div className="dj-plan">
 <small>{data.category} · {preview?"TESTE":"MENSALIDADE"}</small>
 <strong>{price} MT <small>/ 30 dias</small></strong>
 <p>{sub.admin_suspended?"Perfil suspenso":trial?"Primeiro mês grátis":days?"Plano activo":complete?"Teste confirmado":"Mensalidade vencida"} · {when(expiry)}</p>
 {days>0&&<><progress max={30} value={Math.max(0,30-days)}/><b>{days===1?"Falta 1 dia":"Faltam "+days+" dias"} para {trial?"a primeira mensalidade":"renovar"}</b></>}
 {!complete&&sub.status==="past_due"&&sub.grace_ends_at&&<b>Tolerância até {when(sub.grace_ends_at)}</b>}
 </div>
 {complete?<div className="dj-result">Teste confirmado pela administração. A assinatura real não foi alterada.</div>:preview&&<div className="bill-test">Teste · Não transfira dinheiro. O ficheiro será enviado à administração como teste. Use uma imagem sem dados pessoais.</div>}
 {complete?null:pending?<div className="dj-result">Comprovativo em análise. Aguarde a confirmação antes de voltar a pagar.</div>:sub.admin_suspended?<p>Contacte a administração.</p>:trial?<p>Os 30 dias grátis contam desde o cadastro. A primeira mensalidade vence a {when(sub.trial_ends_at)}.</p>:!choice?<p>Aguarde os dados oficiais de pagamento.</p>:<>
 <h3>Como quer pagar?</h3>
 <div className="bill-methods">{choices.map(m=><button type="button" key={m.id} aria-pressed={m.id===method} onClick={()=>{setMethod(m.id);copy(false)}}>{m.image&&<img width="42" height="42" src={m.image} alt=""/>}{m.name}</button>)}</div>
 <div className="bill-target"><div><strong>{choice.number}</strong><span>{choice.to}</span></div>
 <button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(choice.number);copy(true)}catch{setMessage("Seleccione o número para o copiar.")}}}>{copied?"Copiado ✓":"Copiar"}</button></div>
 {!preview&&<p>Transfira {price} MT e envie o comprovativo abaixo. {s.payment_instructions}</p>}
 <form onSubmit={submit}>
 <label>ID da transacção ou mensagem<textarea required name="transaction_reference" minLength={3} maxLength={1000} rows={3} placeholder="Cole aqui o ID ou a mensagem de confirmação"/></label>
 <small>Não inclua PINs, códigos de acesso ou o seu saldo.</small>
 <label>Comprovativo · imagem ou PDF até 4 MB<input type="file" required accept="image/jpeg,image/png,image/webp,application/pdf" name="proof"/></label>
 <button className="bill-send" disabled={busy}>{busy?"A enviar…":preview?"Enviar teste à administração":"Enviar comprovativo"}</button>
 </form></>}
 {message&&<p className="dj-result" role="status">{message}</p>}
 {preview&&<a href="/admin/assinaturas">Ver comprovativos na administração →</a>}
 <details open={pending}><summary>Histórico de pagamentos ({payments.length})</summary>
 {payments.map((p:any)=><div key={p.id} className="bill-history"><span>{when(p.submitted_at)} · {choices.find(m=>m.id===p.payment_method)?.name||p.payment_method}</span><b>{p.amount} MT · {p.status==="approved"?"Confirmado":p.status==="rejected"?"Rejeitado":"Pendente"}</b>{p.rejection_reason&&<p>{p.rejection_reason}</p>}</div>)}
 {!payments.length&&<p>Sem pagamentos registados.</p>}</details>
 <div className="dj-views">Visitas ao perfil este mês <b>{data.monthlyViews??"—"}</b></div>
 </section>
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
  const [portfolioPreview,setPortfolioPreview]=useState("")
  const [sendingPhoto,setSendingPhoto]=useState(false)
  useEffect(()=>{
    if(!portfolioFile){setPortfolioPreview("");return}
    const url=URL.createObjectURL(portfolioFile)
    setPortfolioPreview(url)
    return ()=>URL.revokeObjectURL(url)
  },[portfolioFile])
  async function addWork(){
    if(!portfolioFile||sendingPhoto)return
    setSendingPhoto(true)
    setMessage("")
    try{
      const fd=new FormData()
      fd.set("photo",await prepareWorkPhoto(portfolioFile))
      fd.set("caption",portfolioCaption)
      const r=await authFetch("/api/account/portfolio",{method:"POST",body:fd})
      const j=await r.json().catch(()=>null)
      if(!r.ok||!j?.item)throw Error(j?.error||"Não foi possível adicionar a foto.")
      setPortfolio(current=>[j.item,...current])
      setPortfolioFile(null)
      setPortfolioCaption("")
      setMessage("Foto adicionada ao portfólio.")
    }catch(error){
      setMessage(error instanceof Error?error.message:"Não foi possível adicionar a foto.")
    }finally{setSendingPhoto(false)}
  }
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
  return <main className="account-page"><header className="account-top"><a className="brand" href="/"><img className="dj-symbol" src="/djobaja.webp" alt=""/>DjobaJá</a><div className="account-actions"><a href="/">Voltar ao início</a><button type="button" className="logout-button" onClick={()=>void logout()}>Sair da conta</button></div></header><section className="account-shell"><div className="account-heading"><div className="account-avatar">{profile.photo_url ? <img src={profile.photo_url} alt="Foto de perfil" /> : <span>{profile.full_name?.charAt(0).toUpperCase()}</span>}</div><div><p className="eyebrow">A MINHA CONTA</p><h1>{profile.full_name}</h1><span>{isProvider ? provider?.is_company?"Empresa":"Prestador" : "Conta de cliente"} · sessão ativa</span></div></div><nav className="my-sections" aria-label="A minha conta">{tabs.map(([id,title])=><a key={id} aria-current={active===id||active==="receber"&&id==="saldo"?"page":undefined} href={id==="saldo"?"/saldo":"#"+id}>{title}</a>)}</nav>
  {active==="assinatura"&&<SubscriptionPanel/>}
  {active==="saldo"&&<a href="/saldo">Consultar saldo</a>}
  {active==="portfolio"&&<section className="form-card"><div className="portfolio-box"><p className="eyebrow">PORTFÓLIO DE TRABALHOS</p><h3>Mostre trabalhos reais aos clientes</h3><p className="privacy-note">Use apenas fotografias suas ou autorizadas. Prefira a horizontal (16:9). Fotos verticais são ajustadas sem cortes. A mais recente será a capa.</p><label className="upload">Foto do trabalho<input type="file" accept="image/jpeg,image/png,image/webp" disabled={sendingPhoto} onChange={e=>{setPortfolioFile(e.target.files?.[0] ?? null);e.target.value="";setMessage("")}} /></label>{portfolioPreview&&<img className="portfolio-preview" src={portfolioPreview} alt="Pré-visualização da foto do trabalho"/>}<input className="portfolio-caption" disabled={sendingPhoto} placeholder="Legenda opcional, por exemplo: instalação elétrica" value={portfolioCaption} onChange={e=>setPortfolioCaption(e.target.value)} /><button type="button" className="location-consent" disabled={!portfolioFile||sendingPhoto} onClick={addWork}>{sendingPhoto?"A enviar…":"Adicionar foto"}</button><div className="portfolio-grid">{portfolio.map(item=><figure key={item.id}><img src={item.url} alt={item.caption || "Trabalho do prestador"}/><figcaption>{item.caption || "Trabalho realizado"}<button type="button" onClick={async()=>{const r=await authFetch("/api/account/portfolio",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:item.id})});if(r.ok)setPortfolio(current=>current.filter(x=>x.id!==item.id));}}>×</button></figcaption></figure>)}</div></div>{message&&<p role="status">{message}</p>}</section>}
  {["perfil","trabalho","receber"].includes(active)&&<form key={active} onSubmit={save} className="account-form">
  {active==="receber"&&<><a href="/saldo">← Voltar ao saldo</a><div className="payout-fields"><p className="eyebrow">RECEBIMENTOS DO PRESTADOR</p><p className="privacy-note">Estes dados ficam protegidos e só são usados pela administração para processar o pagamento do serviço.</p><label>M-Pesa<input inputMode="numeric" placeholder="Número M-Pesa" value={form.mpesa_number ?? ""} onChange={e => update("mpesa_number", e.target.value)} /></label><label>e-Mola<input inputMode="numeric" placeholder="Número e-Mola" value={form.emola_number ?? ""} onChange={e => update("emola_number", e.target.value)} /></label><label>Banco<input placeholder="Nome do banco" value={form.bank_name ?? ""} onChange={e => update("bank_name", e.target.value)} /></label><label>Conta bancária<input placeholder="Número da conta" value={form.bank_account ?? ""} onChange={e => update("bank_account", e.target.value)} /></label><label>NIB<input placeholder="NIB" value={form.bank_nib ?? ""} onChange={e => update("bank_nib", e.target.value)} /></label></div></>}
  {active==="perfil"&&<div className="form-card"><p className="eyebrow">DADOS PESSOAIS</p><h2>Dados de contacto</h2><label>{provider?.is_company?"Nome da empresa":"Nome completo"}<input value={form.full_name ?? ""} minLength={3} required onChange={e => update("full_name", e.target.value)} /></label><label>Contacto<input value={String(form.phone ?? "").replace(/^\+?258/,"")} inputMode="numeric" pattern="[0-9]{9}" maxLength={9} onChange={e => update("phone", e.target.value)} placeholder="9 dígitos" /></label><label>Zona/cidade<input value={form.city ?? ""} onChange={e => update("city", e.target.value)} placeholder="Ex.: Matola" /></label><label className="upload">Mudar foto de perfil<input type="file" accept="image/jpeg,image/png,image/webp" capture="user" onChange={e => setPhoto(e.target.files?.[0] ?? null)} />{photo && <small>{photo.name}</small>}</label></div>}
  {active==="trabalho" && <div className="form-card"><p className="eyebrow">PERFIL PROFISSIONAL</p><h2>{provider?.is_company?"Perfil da empresa":"Os meus serviços"}</h2><label>{provider?.is_company?"Sector":"Profissão"}<input readOnly={provider?.is_company} value={form.category ?? ""} onChange={e => update("category", e.target.value)} /></label><label>Província<input value={form.province ?? ""} onChange={e => update("province", e.target.value)} /></label><label>Distrito<input value={form.district ?? ""} onChange={e => update("district", e.target.value)} /></label><label>Sobre o seu trabalho · {wordCount(form.bio??"")} palavras (mínimo 25)<textarea maxLength={1200} value={form.bio ?? ""} onChange={e => update("bio", e.target.value)} /></label><label>Serviços oferecidos<textarea placeholder="Ex.: reparação, manutenção e diagnóstico" value={form.services_offered ?? ""} onChange={e => update("services_offered", e.target.value)} /></label><label>Horário de atendimento<input placeholder="Ex.: Segunda a sábado · 08:00–17:00" value={form.working_hours ?? ""} onChange={e => update("working_hours", e.target.value)} /></label><label>Disponibilidade<input placeholder="Ex.: Respondo em até 30 minutos" value={form.availability_note ?? ""} onChange={e => update("availability_note", e.target.value)} /></label><label className="availability-toggle"><input type="checkbox" checked={form.available !== "false"} onChange={e => update("available", String(e.target.checked))} /> Estou disponível para novos pedidos</label><label className="availability-toggle"><input type="checkbox" checked={String(form.public_contact_enabled)==="true"} onChange={e => update("public_contact_enabled", String(e.target.checked))} /> Mostrar o meu contacto no perfil público (telefone e WhatsApp)</label><label>Anos de experiência<input type="number" min={0} value={form.years_experience ?? 0} onChange={e => update("years_experience", e.target.value)} /></label><button type="button" className="location-consent" onClick={()=>void useLocation()}>⌖ Actualizar GPS com precisão elevada</button>{form.latitude && <small className="privacy-note">GPS guardado com precisão de ±{Math.round(Number(form.location_accuracy_meters)||0)} m. A localização exacta nunca é mostrada publicamente.</small>}<p className="verification-note">Estado do perfil: <b>{provider?.verification === "approved" ? "Aprovado" : "Em análise"}</b>. O BI permanece protegido e não é editável nesta área.</p></div>}<button className="primary account-save" disabled={busy}>{busy ? "A guardar…" : "Guardar alterações"}</button>{message && <p className="account-message">{message}</p>}</form>}
  {active==="seguranca"&&<section className="form-card"><p className="eyebrow">SEGURANÇA</p><h2>Os seus dados continuam protegidos</h2><p>O BI e os certificados permanecem privados e só podem ser consultados no painel administrativo autorizado. Para alterar a palavra-passe, use o fluxo de recuperação de conta.</p></section>}</section><div className="mobile-dock"><a href="/"><span className="dock-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg></span><small>Início</small></a><a href="/#prestadores"><span className="dock-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg></span><small>Explorar</small></a><a href="/pedidos"><span className="dock-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v3h3v15H4V6h3z"/><path d="M9 3h6v5H9zM8 13h8M8 17h6"/></svg></span><small>Pedidos</small></a><a href="/conversas"><span className="dock-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v13H9l-5 4z"/><path d="M8 9h8M8 13h5"/></svg></span><small>Conversas</small></a><a className="dock-active" href="/conta"><span className="dock-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></span><small>Conta</small></a></div></main>;
}
