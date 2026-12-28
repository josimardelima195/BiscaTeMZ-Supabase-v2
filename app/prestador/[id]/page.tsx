"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { browserSupabase } from "@/lib/supabase";

const supabase = browserSupabase();
const fallback: Record<string,string> = { "Mecânico":"/service-images/mechanic.jpg", "Professor":"/service-images/teacher.jpg", "Pedreiro":"/service-images/mason.jpg", "Canalizador":"/service-images/plumber.jpg", "Limpeza doméstica":"/service-images/cleaner.jpg", "Eletricista":"/service-images/electrician.jpg", "Pintor":"/service-images/painter.jpg" };
function stars(value:number){ return "★".repeat(Math.max(0,Math.min(5,Math.round(value)))) + "☆".repeat(Math.max(0,5-Math.round(value))); }
export default function ProviderPage(){
  const [tab,setTab]=useState(0);
  const params=useParams<{id:string}>(); const [data,setData]=useState<any>(null); const [error,setError]=useState("");
  useEffect(()=>{if(!params.id)return;fetch(`/api/providers/${params.id}`).then(async r=>{const j=await r.json();if(!r.ok)throw new Error(j.error);setData(j)}).catch(e=>setError(e.message||"Não foi possível carregar o perfil."))},[params.id]);
  const p=data?.provider; const portfolio=data?.portfolio??[]; const reviews=data?.reviews??[]; const profile=Array.isArray(p?.profile)?p.profile[0]:p?.profile;
  const cover=portfolio[0]?.url||(p?.is_company&&profile?.photo_url)||fallback[p?.category]||"/service-images/worker-africa.jpg";
  const reviewAverage=Number(p?.rating||0);
  useEffect(()=>{
    if(!p?.id)return;
    const id=p.id;
    void supabase.auth.getSession().then(async ({data:{session}})=>{
      if(session?.user.id===id)return;
      const key="djoba:view:"+id;
      try{if(Date.now()-Number(sessionStorage.getItem(key))<1800000)return;sessionStorage.setItem(key,String(Date.now()))}catch{}
      let visitor="";try{visitor=localStorage.getItem("dj-audience")||crypto.randomUUID();localStorage.setItem("dj-audience",visitor)}catch{}
      const response=await fetch("/api/providers/"+id+"/view",{method:"POST",headers:session?{Authorization:"Bearer "+session.access_token}:{"x-visitor":visitor}});
      if(!response.ok)sessionStorage.removeItem(key);
    }).catch(()=>{});
  },[p?.id]);
  if(error)return <main className="provider-detail-page"><a href="/" className="detail-back">← Voltar</a><section className="detail-empty">{error}</section></main>;
  if(!p)return <main className="provider-detail-page"><section className="detail-empty">A carregar perfil…</section></main>;
  return <main className="provider-detail-page" data-contact={p.id} data-name={profile?.full_name}><div className="detail-shell"><div className="detail-cover"><img src={cover} alt={`Trabalho de ${p.category}`} /><a href="/" className="detail-back">←</a><button className="detail-share" onClick={()=>navigator.share?.({title:profile?.full_name,url:location.href})}>↗</button><span>{portfolio.length?`1/${portfolio.length}`:"Perfil profissional"}</span></div><section className="detail-heading"><div className="detail-avatar"><img src={profile?.photo_url||"/avatar.svg"} alt="" /></div><div><h1>{profile?.full_name}</h1><p>{p.category} · {p.is_company?"Empresa aprovada":"Perfil verificado"}</p><button type="button" className="detail-rating" onClick={()=>setTab(2)}><b>{stars(reviewAverage)}</b> <strong>{reviewAverage?reviewAverage.toFixed(1):"Novo"}</strong> <span>({p.review_count||reviews.length||0} avaliações)</span></button>{data.metrics&&<p className="dj-metrics">{data.metrics.visitors} visitantes este mês{data.metrics.total>0&&<> · Contacto {data.metrics.rating}/5 ★ ({data.metrics.total})</>}</p>}</div></section>
 <div className="dj-profile">
 <section className="dj-info"><small>LOCALIZAÇÃO</small><h2>{[p.district,p.province].filter(Boolean).join(", ")||"Zona por confirmar"}</h2>
 <p><b>{p.available?"Disponível para pedidos":"Indisponível de momento"}</b> · {p.working_hours||"Horário a combinar"}</p>{p.availability_note&&<p>{p.availability_note}</p>}</section>
 <div className="dj-tabs" role="group" aria-label="Informação do profissional">
 {["Perfil","Serviços","Avaliações"].map((title,i)=><button type="button" key={title} aria-pressed={tab===i} onClick={()=>setTab(i)}>{title}</button>)}
 </div>
 <section hidden={tab!==0} className="dj-info"><h2>{p.is_company?"Sobre a empresa":"Sobre o profissional"}</h2><p>{p.bio||p.category}</p>
 <dl>{[["Experiência",p.years_experience?p.years_experience+" ano"+(p.years_experience===1?"":"s"):"Não indicada"],["Certificados",p.certificate_count?p.certificate_count+" enviados":"Sem certificados"],["Serviços concluídos",p.completed_services||0],["Preço inicial",Number(p.starting_price)>0?Number(p.starting_price).toLocaleString("pt-MZ")+" MT":"A combinar"]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>
 <section hidden={tab!==1} className="dj-info"><h2>Serviços</h2><p>{p.services_offered||p.category}</p><div className="detail-gallery">{portfolio.length?portfolio.map((item:any)=><figure key={item.id}><img src={item.url} alt={item.caption||"Trabalho realizado"}/><figcaption>{item.caption||"Trabalho realizado"}</figcaption></figure>):null}</div></section>
 <section hidden={tab!==2} className="dj-info"><h2>Avaliações</h2><ProviderReviews id={p.id}/>{reviews.length?<div className="review-list">{reviews.map((r:any)=><article className="review-item" key={r.id}><div className="review-avatar">{(r.client?.full_name||"C").charAt(0).toUpperCase()}</div><div><b>{r.client?.full_name||"Cliente"}</b><span className="review-stars">{stars(r.rating)}</span><small>{new Date(r.created_at).toLocaleDateString("pt-MZ")}</small><p>{r.comment||"Cliente avaliou este serviço."}</p></div></article>)}</div>:<div className="detail-empty detail-inline">Ainda não há avaliações.</div>}</section></div>{profile?.phone&&<section className="detail-contact-card"><div><small>CONTACTO DIRECTO</small><strong>{profile.phone}</strong><span>Fale directamente com {p.is_company?"a empresa":"este profissional"}.</span></div><div><a href={`tel:${profile.phone}`}>Ligar agora</a><a target="_blank" rel="noreferrer" href={`https://wa.me/258${String(profile.phone).replace(/^\+?258/,"").replace(/\D/g,"")}?text=${encodeURIComponent("Olá "+profile.full_name+", encontrei o seu perfil no Djoba MZ e gostaria de solicitar "+p.category+".")}`}>WhatsApp</a><a href={`sms:${profile.phone}?body=${encodeURIComponent("Olá "+profile.full_name+", encontrei o seu perfil no Djoba MZ e gostaria de solicitar "+p.category+".")}`}>SMS</a></div></section>}<div className="detail-bottom"><a className="primary" href={`/?provider=${p.id}#prestadores`}>Solicitar serviço</a><a className="secondary-action" href="/">Ver outros prestadores</a></div></div></main>;
}

function ProviderReviews({id}:{id:string}){
 const [jobs,setJobs]=useState<any[]>([]),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 useEffect(()=>{
  void supabase.auth.getSession().then(async ({data:{session}})=>{
    if(!session)return;
    const res=await fetch("/api/service-requests",{headers:{Authorization:"Bearer "+session.access_token}});
    if(res.ok)setJobs((await res.json()).requests.filter((j:any)=>j.provider_id===id&&j.client_id===session.user.id&&j.status==="completed"&&!j.reviews?.length&&!j.reviews?.rating));
  }).catch(()=>setMessage("Consulte os seus pedidos para avaliar."));
 },[id]);
 return <><p>Após a conclusão do serviço, o cliente pode avaliar cada pedido uma vez.</p>
 {jobs.map(j=><form className="dj-review" key={j.id} onSubmit={async e=>{
   e.preventDefault();const fd=new FormData(e.currentTarget);setBusy(true);
   try{
     const token=(await supabase.auth.getSession()).data.session?.access_token;
     const r=await fetch("/api/requests/"+j.id+"/review",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(Object.fromEntries(fd))});
     if(r.ok)window.location.reload();else setMessage((await r.json()).error);
   }catch{setMessage("Falha de ligação. Tente de novo.")}finally{setBusy(false)}
 }}><b>{j.service} · {new Date(j.created_at).toLocaleDateString("pt-MZ")}</b>
 <label>Classificação<select name="rating" required defaultValue=""><option value="">Escolha de 1 a 5</option>{[5,4,3,2,1].map(n=><option key={n} value={n}>{stars(n)} · {n}/5</option>)}</select></label>
 <textarea name="comment" maxLength={800} placeholder="Comentário opcional"/><button disabled={busy}>Enviar avaliação</button></form>)}<span role="status">{message}</span></>
}
