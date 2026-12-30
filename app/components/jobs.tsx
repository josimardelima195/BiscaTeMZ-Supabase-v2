"use client"
import {useEffect,useState} from "react"
import {browserSupabase} from "@/lib/supabase"
import {jobDay,jobDeadline} from "@/lib/job-time"
type QuickJob={id:string;title:string;details:string;category:string;budget:number|null;currency:string;mode:"presencial"|"online";location:string|null;preferred_at:string|null;created_at:string;owner_id:string;expires_at?:string|null;photo_url?:string|null;owner?:{full_name?:string;photo_url?:string|null;city?:string|null}|null};

type Props={refreshKey:number;open:()=>void;viewer?:string;provider:boolean;login:()=>void}
export default function QuickJobBoard({refreshKey,open,viewer,provider,login}:Props){
 const [jobs,setJobs]=useState<QuickJob[]>([]),[loading,setLoading]=useState(true)
 const [now,tick]=useState(0),[today,filter]=useState(false),[retry,refresh]=useState(0)
 const [failed,fail]=useState(false),[busy,lock]=useState("")
 const [feedback,notify]=useState<Record<string,string>>({})
 useEffect(()=>{notify({})},[viewer])
 useEffect(()=>{
  let active=true
  const controller=new AbortController()
  async function update(){
   if(document.hidden)return
   try{
    const r=await fetch("/api/quick-jobs",{cache:"no-store",signal:controller.signal})
    if(!r.ok)throw Error()
    const j=await r.json()
    if(active){setJobs(j.jobs??[]);fail(false)}
   }catch{if(active)fail(true)}
   finally{if(active){tick(Date.now());setLoading(false)}}
  }
  filter(false);void update()
  const interval=window.setInterval(update,60000)
  document.addEventListener("visibilitychange",update)
  return ()=>{active=false;controller.abort();window.clearInterval(interval);document.removeEventListener("visibilitychange",update)}
 },[refreshKey,retry])
 const available=jobs.filter(job=>jobDeadline(job)>now)
 const newJobs=available.filter(job=>jobDay(job.created_at,now)==="Hoje")
 const visible=today?newJobs:available
 async function action(job:QuickJob,kind:"close"|"offer"){
  if(!viewer){login();return}
  if(!confirm(kind==="close"?"Retirar este trabalho da lista?":"Avisar o autor de que pode ajudar e enviar o link do seu perfil público?"))return
  lock(job.id)
  try{
   const {data}=await browserSupabase().auth.getSession()
   const res=await fetch("/api/quick-jobs",{method:"PATCH",headers:{"Content-Type":"application/json",Authorization:"Bearer "+data.session?.access_token},body:JSON.stringify({id:job.id,action:kind})})
   const result=await res.json()
   if(res.ok&&kind==="close")setJobs(rows=>rows.filter(j=>j.id!==job.id))
   else notify(prev=>({...prev,[job.id]:res.ok?"Autor avisado":result.error||"Tente novamente."}))
  }catch{notify(prev=>({...prev,[job.id]:"Verifique a ligação e tente novamente."}))}
  finally{lock("")}
 }
 return <section className="quick-jobs-section" id="trabalhos">
  <div className="quick-jobs-heading"><div>
   <p className="eyebrow">COMUNIDADE</p><h2>Trabalhos disponíveis</h2>
   <span>Os anúncios ficam visíveis durante 7 dias.</span>
  </div><button className="secondary-action" onClick={open}>+ Lançar trabalho</button></div>
  {!!available.length&&<div className="job-tabs">
   <button aria-pressed={!today} onClick={()=>filter(false)}>Últimos 7 dias · {available.length}</button>
   <button aria-pressed={today} onClick={()=>filter(true)}>Hoje · {newJobs.length}</button>
  </div>}
  {failed&&<div role="alert" className="quick-jobs-empty">Não foi possível actualizar os trabalhos.<button onClick={()=>refresh(n=>n+1)}>Tentar novamente</button></div>}
  {loading?<p className="empty">A carregar trabalhos…</p>:visible.length?<div className="quick-jobs-grid">
   {visible.map(job=>{
    const days=Math.ceil((jobDeadline(job)-now)/86400000)
    const mine=viewer===job.owner_id
    return <article className="quick-job-card" key={job.id}>
     {job.photo_url&&<img className="quick-job-photo" src={job.photo_url} alt="Fotografia do trabalho"/>}
     <div className="quick-job-top"><span className="job-category">{job.category}</span><time dateTime={job.created_at}>{jobDay(job.created_at,now)}</time></div>
     <h3>{job.title}</h3><p>{job.details}</p>
     <div className="quick-job-meta">{[job.mode==="online"?"Online":"Presencial",job.location,job.preferred_at&&new Date(job.preferred_at).toLocaleString("pt-MZ",{dateStyle:"short",timeStyle:"short",timeZone:"Africa/Maputo"})].filter(Boolean).join(" · ")}</div>
     <div className="quick-job-bottom"><strong>{job.budget==null?"A combinar":Number(job.budget).toLocaleString("pt-MZ")+" MT"}</strong><small>{days===1?"Últimas 24 h":"Expira em "+days+" dias"}</small></div>
     <div className="job-author"><span>{mine?"O seu anúncio":job.owner?.full_name||"Membro"}</span>
      {(mine||provider||!viewer)&&feedback[job.id]!=="Autor avisado"&&<button disabled={!!busy} onClick={()=>action(job,mine?"close":"offer")}>{mine?"Encerrar":viewer?"Posso ajudar":"Entrar para ajudar"}</button>}
     </div>
     {feedback[job.id]&&<small role="status">{feedback[job.id]}</small>}
    </article>
   })}
  </div>:!failed&&<div className="quick-jobs-empty">{today?"Ainda não há trabalhos de hoje.":"Ainda não há trabalhos disponíveis."}</div>}
 </section>
}
