"use client"
import {useState,useEffect,useRef} from "react"
import {browserSupabase} from "@/lib/supabase"
const db=browserSupabase()
const money=(v:number)=>Number(v).toLocaleString("pt-MZ")+" MT"
const date=(v:string)=>v?new Date(v).toLocaleDateString("pt-MZ",{timeZone:"Africa/Maputo",dateStyle:"medium"}):"—"
const labels:Record<string,string>={pending:"Em análise",approved:"Confirmado",rejected:"Rejeitado",trial:"Grátis",active:"Activa",past_due:"Em tolerância",suspended:"Suspensa",mpesa:"M-Pesa",emola:"e-Mola",nib:"Banco"}
async function api(payload?:any,query=""){
 const token=(await db.auth.getSession()).data.session?.access_token
 const r=await fetch("/api/admin/subscriptions"+query,{headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},method:payload?"PATCH":"GET",body:payload?JSON.stringify(payload):undefined,cache:"no-store"})
 const j=await r.json()
 if(!r.ok)throw Error(j.error||"Não foi possível concluir.")
 return j
}
function Revenue({months,total}:{months:any[],total:number}){
 const [chart,toggle]=useState(false)
 const now=new Date(Date.now()+7200000)
 const rows=Array.from({length:6},(_,i)=>{
  const d=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth()-5+i,1))
  const key=d.toISOString().slice(0,7),match=months.find(m=>m.month_key===key)
  return {key,title:d.toLocaleDateString("pt-MZ",{month:"short",year:"2-digit",timeZone:"UTC"}),value:Number(match?.total||0),count:Number(match?.payments||0)}
 })
 const max=Math.max(1,...rows.map(m=>m.value))
 return <section className="dj-income">
 <div className="dj-income-top"><div><small>Receita de mensalidades</small><strong>{money(total)}</strong></div>
 <button aria-expanded={chart} onClick={()=>toggle(!chart)}>{chart?"Ocultar gráfico":"Ver gráfico"}</button></div>
 <p>{money(rows[5].value)} este mês · {rows[5].count} pagamentos confirmados</p>
 {chart&&<div className="dj-chart"><b>Últimos 6 meses</b>{rows.map(m=><div key={m.key}><span>{m.title}</span><div><i style={{width:100*m.value/max+"%"}}/></div><b>{money(m.value)}</b></div>)}<small>Receita bruta em MT. Exclui testes, rejeições e pagamentos pendentes.</small></div>}
 </section>
}
const fields=[["mpesa_number","Número M-Pesa"],["mpesa_recipient","Destinatário M-Pesa"],["emola_number","Número e-Mola"],["emola_recipient","Destinatário e-Mola"],["bank_name","Banco"],["bank_account_name","Titular da conta bancária"],["bank_nib","NIB"],["payment_instructions","Instruções adicionais"]]
export default function Subscriptions(){
 const [data,set]=useState<any>(),[section,tab]=useState("Comprovativos"),[filter,choose]=useState("pending"),[search,find]=useState(""),[note,say]=useState(""),[busy,wait]=useState(false)
 const version=useRef(0)
 async function load(){
  const v=++version.current
  try{const next=await api();if(v===version.current)set(next)}catch(e:any){if(v===version.current)say(e.message)}
 }
 useEffect(()=>{
  void load()
  function refresh(){if(!document.hidden)void load()}
  window.addEventListener("focus",refresh)
  const interval=setInterval(refresh,45000)
  return ()=>{version.current++;clearInterval(interval);window.removeEventListener("focus",refresh)}
 },[])
 async function act(payload:any){
  if(busy)return
  wait(true);say("")
  try{const result=await api(payload);say(result.test?"Teste analisado. A receita e a assinatura não mudaram.":"Alteração guardada.");await load()}
  catch(e:any){say(e.message)}finally{wait(false)}
 }
 async function openProof(p:any){
  const win=window.open("about:blank","_blank")
  if(win)win.opener=null
  try{const j=await api(undefined,"?proof="+encodeURIComponent(p.id)+(p.test?"&test=1":""));if(win)win.location.replace(j.url);else location.assign(j.url)}
  catch(e:any){win?.close();say(e.message)}
 }
 if(!data)return <main className="dj-ledger"><p>{note||"A carregar mensalidades…"}</p><a href="/admin">Voltar ao painel</a></main>
 const c=data.counts
 const matches=(...parts:string[])=>parts.join(" ").toLowerCase().includes(search.trim().toLowerCase())
 const pay=data.payments.filter((p:any)=>(filter==="all"||filter===p.status||filter==="test"&&p.test)&&matches(p.profile?.full_name,p.profile?.phone,p.transaction_reference))
 const accounts=data.subscriptions.filter((s:any)=>matches(s.profile?.full_name,s.provider.category,s.profile?.phone))
 return <main className="dj-ledger">
 <a href="/admin">← Administração</a>
 <div className="dj-row"><h1>Mensalidades</h1><button onClick={()=>{say("");void load()}}>Actualizar</button></div>
 <Revenue months={data.months} total={c.revenue}/>
 <div className="dj-kpis">{[["Em análise",c.pending],["Grátis",c.trial],["Activas",c.active],["Em tolerância",c.past_due],["Suspensas",c.suspended]].map(([label,n])=><div key={label}><span>{label}</span><b>{n}</b></div>)}</div>
 <div className="dj-ledger-nav">{["Comprovativos","Contas","Recebimento"].map(t=><button key={t} aria-pressed={section===t} onClick={()=>{tab(t);find("");say("")}}>{t}</button>)}</div>
 {note&&<p role="status" className="dj-result">{note}</p>}
 {section!=="Recebimento"&&<div className="dj-tools">
 <input type="search" aria-label="Pesquisar" placeholder={section==="Contas"?"Nome, telefone ou categoria":"Nome, telefone ou referência"} value={search} onChange={e=>find(e.target.value)}/>
 {section==="Comprovativos"&&<select aria-label="Estado do comprovativo" value={filter} onChange={e=>choose(e.target.value)}>
 <option value="pending">Em análise ({c.pending})</option><option value="approved">Confirmados</option><option value="rejected">Rejeitados</option><option value="test">Testes</option><option value="all">Todos</option></select>}</div>}
 {section==="Comprovativos"&&<>
 <h2>Comprovativos recebidos · {pay.length}</h2>
 {!pay.length&&<div className="dj-blank">Nenhum comprovativo nesta selecção.</div>}
 {pay.map((p:any)=><article key={p.id}>
 <div className="dj-row"><div><b>{p.profile?.full_name||"Prestador"}</b> {p.test&&<mark>Teste · sem receita</mark>}<p>{p.profile?.phone} · {date(p.submitted_at)}</p></div>
 <div><b>{money(p.amount)}</b><p>{labels[p.payment_method]} · {labels[p.status]}</p></div></div>
 <div className="dj-ref">{p.transaction_reference}</div>
 {p.rejection_reason&&<p>{p.rejection_reason}</p>}
 <div className="dj-controls"><button onClick={()=>void openProof(p)}>Ver comprovativo ↗</button>
 {p.status==="pending"&&<>
 <button className="negative" disabled={busy} onClick={()=>{const reason=prompt("Motivo da rejeição");if(reason)void act({action:"reject",id:p.id,test:p.test,reason})}}>Rejeitar</button>
 <button className="positive" disabled={busy} onClick={()=>{if(confirm(p.test?"Confirmar o teste sem alterar a receita?":"Confirmou a entrada de "+money(p.amount)+" na conta do Djoba MZ?"))void act({action:"approve",id:p.id,test:p.test})}}>{p.test?"Confirmar teste":"Confirmar pagamento"}</button></>}</div></article>)}
 </>}
 {section==="Contas"&&<><h2>Contas profissionais · {accounts.length}</h2>{accounts.map((s:any)=><article key={s.id} className="dj-row"><div><b>{s.profile?.full_name}</b><p>{s.provider.is_company?"Empresa":"Prestador"} · {s.provider.category} · {s.amount?money(s.amount):"Sem preço"}</p><p>{labels[s.status]} · Vencimento em {date(s.current_period_end||s.trial_ends_at)}</p></div>
 <button disabled={busy} onClick={()=>{if(confirm((s.admin_suspended?"Reactivar ":"Suspender ")+s.profile?.full_name+"?"))void act({action:s.admin_suspended?"reactivate":"suspend",provider_id:s.provider_id,reason:"Suspensão administrativa"})}}>{s.admin_suspended?"Reactivar":"Suspender"}</button></article>)}</>}
 {section==="Recebimento"&&<form className="dj-settings" onSubmit={e=>{e.preventDefault();void act({action:"settings",...Object.fromEntries(new FormData(e.currentTarget))})}}>
 <h2>Contas do Djoba MZ</h2>{fields.map(([key,label])=><label key={key}>{label}<input name={key} defaultValue={data.settings?.[key]||""}/></label>)}
 <button className="positive" disabled={busy}>Guardar alterações</button></form>}
 </main>
}
