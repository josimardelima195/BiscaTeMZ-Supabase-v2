"use client";
import { FormEvent, useEffect, useState } from "react";
import { browserSupabase } from "@/lib/supabase";

const supabase=browserSupabase();
type Registration={is_company:boolean;bio:string;services_offered:string;years_experience:number;starting_price:number;id:string;category:string;province:string;district:string;verification:string;profile:{full_name:string;phone:string;photo_url:string};documents:{id:string;kind:string;status:string;automated_status?:string;automated_score?:number|null;automated_notes?:string|null;url?:string|null;storage_error?:string|null;file_name?:string}[]};
function DocumentLink({doc}:{doc:Registration["documents"][number]}){const image=/\.(jpe?g|png|webp|gif)$/i.test(doc.file_name??"")||doc.kind.startsWith("bi_");if(!doc.url)return <span className="doc-error" title={doc.storage_error??"URL temporária indisponível"}>{doc.kind} · indisponível</span>;return <a className="doc-item" target="_blank" rel="noreferrer" href={doc.url}>{image?<img className="doc-preview" src={doc.url} alt={`Pré-visualização ${doc.kind}`}/>:<span className="doc-file">PDF</span>}<span>{doc.kind} ↗</span></a>};
async function call(url:string,init:RequestInit={}){const {data:{session}}=await supabase.auth.getSession();return fetch(url,{...init,headers:{...init.headers,Authorization:`Bearer ${session?.access_token??""}`}});}


const labels:Record<string,string>={pending:"Pendente",approved:"Aprovado",rejected:"Recusado",requested:"Pedido recebido",accepted:"Aceite",scheduled:"Agendado",completed:"Concluído",cancelled:"Cancelado",declined:"Recusado"};
const filters={pending:"Pendentes",approved:"Aprovados",rejected:"Recusados",all:"Todos",stats:"Estatísticas"};
const normalize=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();

export default function Admin(){
 const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[notice,setNotice]=useState(""),[reset,setReset]=useState(false);
 const [rows,setRows]=useState<Registration[]>([]),[dashboard,setDashboard]=useState<any>(null);
 const [allowed,setAllowed]=useState(false),[busy,setBusy]=useState(true),[query,setQuery]=useState("");
 const [kind,setKind]=useState("all");
 const [filter,setFilter]=useState<keyof typeof filters>("pending");
 async function load(){
  const [r,d]=await Promise.all([call("/api/admin/registrations"),call("/api/admin/dashboard")]);
  if(!r.ok){setAllowed(false);throw Error((await r.json()).error)}
  setRows((await r.json()).registrations);setAllowed(true);
  setDashboard(d.ok?await d.json():null);
 }
 async function run(task:()=>Promise<void>){
  setBusy(true);setNotice("");
  try{await task()}catch(e){setNotice(e instanceof Error?e.message:"Não foi possível concluir. Tente novamente.")}finally{setBusy(false)}
 }
 useEffect(()=>{void run(async()=>{if((await supabase.auth.getSession()).data.session)await load()})},[]);
 function login(e:FormEvent){
  e.preventDefault();
  void run(async()=>{
   if(reset){
    const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin+"/admin"});
    setNotice(error?"Não foi possível enviar o link. Tente novamente mais tarde.":"Se a conta existir, receberá um link no e-mail. Verifique também o spam.");
    return;
   }
   const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
   if(error)throw Error("Verifique o e-mail e a palavra-passe.");
   setPassword("");await load();
  });
 }
 function decide(row:Registration,status:string){
  const remove=status==="remove";
  if(!confirm((remove?"Remover a conta de ":status==="approved"?"Aprovar o cadastro de ":"Recusar o cadastro de ")+row.profile.full_name+"?"+(remove?" Com pedidos ou pagamentos, o perfil será desactivado. Sem histórico, a conta e os documentos serão apagados definitivamente.":"")))return;
  void run(async()=>{
   const r=await call("/api/admin/registrations",{method:remove?"DELETE":"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:row.id,status})});
   const j=await r.json();if(!r.ok)throw Error(j.error);
   await load();setNotice(j.message||(remove?"Conta removida.":"Cadastro "+labels[status].toLowerCase()+"."));
  });
 }
 if(!allowed)return <main className="mz-login"><form onSubmit={login}>
 <a href="/" className="mz-logo">Djoba MZ</a><small>ÁREA ADMINISTRATIVA</small>
 <h1>{reset?"Recuperar acesso":"Entrar no painel"}</h1>
 <label>E-mail administrativo<input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)}/></label>
 {!reset&&<label>Palavra-passe<input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>}
 <button disabled={busy}>{busy?"Aguarde…":reset?"Enviar link de recuperação":"Entrar"}</button>
 <button type="button" onClick={()=>{setReset(!reset);setPassword("");setNotice("")}}>{reset?"Voltar ao login":"Esqueci a palavra-passe"}</button>
 {notice&&<p role="status">{notice}</p>}</form></main>;
 const scoped=rows.filter(r=>kind==="all"||r.is_company===(kind==="company"));
 const count=(key:string)=>scoped.filter(r=>key==="all"||r.verification===key).length;
 const visible=scoped.filter(r=>(filter==="all"||filter===r.verification)&&normalize([r.profile.full_name,r.profile.phone,r.category,r.district,r.province].join(" ")).includes(normalize(query.trim())));
 const categories=scoped.filter(r=>r.verification==="approved").reduce<Record<string,number>>((acc,r)=>{acc[r.category]=(acc[r.category]||0)+1;return acc},{});
 const stats=dashboard?.summary;
 return <main className="mz-admin"><div className="mz-wrap">
 <div className="mz-top"><a className="mz-logo" href="/">Djoba MZ</a>
 <button disabled={busy} onClick={()=>void run(load)}>{busy?"A actualizar…":"Actualizar"}</button>
 <button onClick={()=>void run(async()=>{await supabase.auth.signOut({scope:"local"});window.location.replace("/admin")})}>Sair</button></div>
 <div className="mz-hero"><small>ADMINISTRAÇÃO</small><h1>Visão geral</h1>
 <div className="mz-metrics">{[["Cadastros pendentes",rows.filter(r=>r.verification==="pending").length],["Perfis visíveis",stats?.visible],["Clientes",stats?.clients],["Pedidos",stats?.totalRequests],["Em curso",stats?.inProgress],["Concluídos",stats?.completed]].map(([title,n])=><div key={title}><strong>{n??"—"}</strong>{title}</div>)}</div></div>
 <div className="mz-links"><a href="/admin/assinaturas">Mensalidades ↗<span>{stats?.pending??"—"} por validar</span></a><a href="/admin/pedidos">Pedidos ↗<span>Acompanhar serviços</span></a><a href="/admin/transacoes">Transacções ↗<span>Pagamentos anteriores</span></a></div>
 {!stats&&<p>Estatísticas indisponíveis. Actualize para tentar novamente.</p>}
 {notice&&<p className="dj-info" role="status">{notice}</p>}
 <h2>Cadastros</h2><div className="mz-filters">{[["all","Todos os perfis"],["individual","Profissionais"],["company","Empresas"]].map(([id,title])=><button key={id} aria-pressed={kind===id} onClick={()=>{setKind(id);setQuery("")}}>{title}</button>)}</div><div className="mz-filters">{(Object.keys(filters) as (keyof typeof filters)[]).map(k=><button key={k} aria-pressed={filter===k} onClick={()=>{setQuery("");setFilter(k)}}>{filters[k]} {k!=="stats"&&count(k)}</button>)}</div>
 {filter==="stats"?<div className="mz-stat">
 <article><h3>Perfis aprovados por profissão</h3>{Object.entries(categories).sort((a,b)=>b[1]-a[1]).map(([key,n])=><p key={key}>{key} · {n}<progress value={n} max={count("approved")}/></p>)}</article>
 <article><h3>Assinaturas da plataforma</h3><p>Pagas em vigor · {stats?.active??"—"}</p><p>Em período gratuito · {stats?.trial??"—"}</p><h3>Últimos pedidos</h3>{dashboard?.requests.map((r:any)=><p key={r.id}>{r.service} · {labels[r.status]||r.status} · {new Date(r.created_at).toLocaleDateString("pt-MZ")}</p>)}</article></div>:<>
 <input type="search" placeholder="Pesquisar por nome, contacto, profissão ou zona" value={query} onChange={e=>setQuery(e.target.value)}/>
 {!visible.length&&<p className="dj-info">{query?"Sem resultados para esta pesquisa.":filter==="pending"?"Todos os cadastros foram analisados.":"Sem cadastros nesta lista."}</p>}
 {visible.map(row=><article className="mz-row" key={row.id}>
 <div className="mz-person"><img src={row.profile.photo_url||"/avatar.svg"} alt=""/><div><h3>{row.profile.full_name}</h3><p>{row.is_company?"Empresa":"Profissional"} · {row.category} · {row.district}, {row.province}</p><p>{row.profile.phone}</p></div><b>{labels[row.verification]}</b></div>
 <details><summary>Perfil e documentos ({row.documents.length})</summary><p>{row.bio}</p><p>{row.services_offered}</p><p>{row.years_experience} anos de experiência · {row.starting_price?row.starting_price+" MT":"Preço a combinar"}</p>
 <div className="docs">{row.documents.map(d=><div key={d.id}><DocumentLink doc={d}/><small>{d.automated_status==="fail"?"Falha na triagem":d.automated_status==="pass"?"Triagem concluída":"Revisão manual"}</small></div>)}</div>
 <p>Confirme a identidade e a validade dos documentos antes de aprovar.</p></details>
 <div className="mz-actions"><button disabled={busy} onClick={()=>decide(row,"remove")}>Remover conta</button>
 {row.verification==="pending"&&<><button disabled={busy} onClick={()=>decide(row,"rejected")}>Recusar</button><button disabled={busy} className="mz-yes" onClick={()=>decide(row,"approved")}>Aprovar</button></>}</div></article>)}</>}
 </div></main>
}
