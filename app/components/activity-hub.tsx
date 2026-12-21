"use client";
import {useEffect,useState} from "react";
import {browserSupabase} from "@/lib/supabase";
const supabase=browserSupabase();
async function authFetch(url:string,init:RequestInit={}){const token=(await supabase.auth.getSession()).data.session?.access_token??"";return fetch(url,{...init,headers:{...init.headers,Authorization:"Bearer "+token}})}
type Props={mode:"pedidos"|"conversas"};
function statusLabel(status:string){return status==="requested"?"A aguardar resposta":status==="accepted"?"Aceite pelo prestador":status==="scheduled"?"Agendado":status==="completed"?"Serviço concluído":status==="cancelled"?"Cancelado":status;}
export default function ActivityHub({mode}:Props){
 const [profile,setProfile]=useState<any>(null),[items,setItems]=useState<any[]>([]),[conversations,setConversations]=useState<any[]>([]),[error,setError]=useState(""),[loading,setLoading]=useState(true),[ratingBusy,setRatingBusy]=useState(""),[actionBusy,setActionBusy]=useState(""),[completeBusy,setCompleteBusy]=useState(""),[quote,setQuote]=useState<Record<string,string>>({}),[quoteNote,setQuoteNote]=useState<Record<string,string>>({});
 const load=async()=>{
  const p=await authFetch("/api/account/profile"),pj=await p.json();
  if(!p.ok){window.location.href="/";return;}
  setProfile(pj.profile);
  if(mode==="pedidos"){const requests=await authFetch("/api/service-requests"),rj=await requests.json();if(!requests.ok){setError(rj.error??"Não foi possível carregar os pedidos.");setLoading(false);return;}setItems(rj.requests??[]);}
  const summary=await authFetch("/api/conversations/summary");if(summary.ok)setConversations((await summary.json()).conversations??[]);
  setLoading(false);
 };
 useEffect(()=>{void load();const timer=window.setInterval(()=>void load(),20000);return()=>window.clearInterval(timer)},[]);
 async function quoteAndAccept(id:string){
  const amount=Number(quote[id]);if(!Number.isFinite(amount)||amount<=0){window.alert("Indique um orçamento válido em MZN.");return;}
  setActionBusy(id);
  const q=await authFetch("/api/requests/"+id+"/quote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({amount,note:quoteNote[id]??""})});
  const qj=await q.json();if(!q.ok){setActionBusy("");window.alert(qj.error??"Não foi possível enviar o orçamento.");return;}
  const accepted=await authFetch("/api/requests/"+id+"/accept",{method:"POST"}),aj=await accepted.json();setActionBusy("");
  if(!accepted.ok){window.alert(aj.error??"O orçamento foi enviado, mas não foi possível aceitar o pedido.");await load();return;}
  window.location.href="/?chat="+aj.conversationId+"&request="+id;
 }
 async function completeService(id:string){
  if(!window.confirm("Confirmar que o serviço foi concluído? O cliente será notificado e poderá avaliar o trabalho."))return;
  setCompleteBusy(id);const response=await authFetch("/api/requests/"+id+"/complete",{method:"POST"}),result=await response.json();setCompleteBusy("");
  if(!response.ok){window.alert(result.error??"Não foi possível concluir.");return;}await load();
 }
 async function review(id:string){
  const raw=window.prompt("Quantas estrelas atribui a este serviço? (1 a 5)","5");if(raw===null)return;
  const rating=Number(raw);if(!Number.isInteger(rating)||rating<1||rating>5){window.alert("Escolha um número entre 1 e 5.");return;}
  const comment=window.prompt("Deixe um comentário sobre a experiência (opcional):","")??"";
  setRatingBusy(id);const response=await authFetch("/api/requests/"+id+"/review",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({rating,comment})});const result=await response.json();setRatingBusy("");
  if(!response.ok){window.alert(result.error??"Não foi possível registar a avaliação.");return;}
  window.alert("Obrigado! A sua avaliação foi registada.");await load();
 }
 if(loading)return <p className="privacy-note">A carregar…</p>;
 if(error)return <p className="account-message">{error}</p>;
 const isProvider=profile?.role==="provider";
 if(mode==="pedidos"){
  const heading=isProvider?"Pedidos recebidos":"Pedidos enviados";
  return <section className="hub-panel"><div className="hub-head"><div><p className="eyebrow">{isProvider?"ACTIVIDADE DO PRESTADOR":"ACTIVIDADE DO CLIENTE"}</p><h2>{heading}</h2><span>{isProvider?"Consulte o problema, as fotografias e a localização antes de responder.":"Acompanhe os seus pedidos. O profissional foi notificado e pode contactá-lo directamente."}</span></div><a className="hub-link" href="/conversas">Conversas</a></div>
   <div className="account-activity">{items.length?items.map((r:any)=>{
    const clientSide=r.client_id===profile.id,otherName=clientSide?r.provider?.full_name??"Prestador":r.client?.full_name??"Cliente";
    const phone=clientSide?r.provider_phone:r.client_phone,phoneDigits=String(phone??"").replace(/^\+?258/,"").replace(/\D/g,""),wa="258"+phoneDigits;
    const chatHref=r.conversation?.id?"/?chat="+r.conversation.id+"&request="+r.id:null;
    const message="Olá "+otherName+", estou a contactar através do Djoba MZ sobre o pedido de "+r.service+".";
    return <article className="activity-card request-activity-card" key={r.id}>
     <div className="activity-main"><div className="request-card-top"><b>{r.service}</b><span className={"request-status status-"+r.status}>{statusLabel(r.status)}</span></div>
      <small>{clientSide?"Profissional: ":"Cliente: "}{otherName}</small>
      <small>{r.service_mode==="online"?"Online / à distância":"Presencial"} · {r.preferred_at?new Date(r.preferred_at).toLocaleString("pt-MZ",{timeZone:"Africa/Maputo"}):"Horário não definido"}</small>
      <small>Local: {r.address_area}</small><p>{r.details}</p>
      {r.attachments?.length>0&&<div className="request-photos">{r.attachments.map((a:any)=><a href={a.url} target="_blank" rel="noreferrer" key={a.id}><img src={a.url} alt="Fotografia anexada ao pedido"/></a>)}</div>}
      {r.map_url&&<a className="request-map-link" href={r.map_url} target="_blank" rel="noreferrer">⌖ Ver localização do serviço no mapa {r.location_accuracy_meters?"· GPS ±"+Math.round(r.location_accuracy_meters)+" m":""}</a>}
      {r.estimated_amount&&<div className="quote-box"><b>Orçamento: {Number(r.estimated_amount).toLocaleString("pt-MZ")} MZN</b>{r.estimate_note&&<small>{r.estimate_note}</small>}</div>}
     </div>
     {!clientSide&&r.status==="requested"&&<div className="provider-quote-action"><label>Orçamento da mão de obra (MZN)<input type="number" min="1" step="0.01" placeholder="Ex.: 1500" value={quote[r.id]??""} onChange={e=>setQuote(current=>({...current,[r.id]:e.target.value}))}/></label><label>Observação (opcional)<input maxLength={600} placeholder="O que está incluído no valor?" value={quoteNote[r.id]??""} onChange={e=>setQuoteNote(current=>({...current,[r.id]:e.target.value}))}/></label><button disabled={actionBusy===r.id} onClick={()=>void quoteAndAccept(r.id)}>{actionBusy===r.id?"A enviar…":"Enviar orçamento e aceitar pedido"}</button></div>}<div className="request-card-actions">
      {phone&&<><a href={"tel:"+phone}>Ligar {clientSide?"ao prestador":"ao cliente"}</a><a target="_blank" rel="noreferrer" href={"https://wa.me/"+wa+"?text="+encodeURIComponent(message)}>WhatsApp</a><a href={"sms:"+phone+"?body="+encodeURIComponent(message)}>SMS</a></>}
      {chatHref&&<a className="request-chat-link" href={chatHref}>Abrir chat</a>}
      {clientSide&&r.status==="completed"&&r.reviews?.[0]&&<span>★ Avaliado · {r.reviews[0].rating}/5</span>}{clientSide&&r.status==="completed"&&!r.reviews?.[0]&&<button disabled={ratingBusy===r.id} onClick={()=>void review(r.id)}>{ratingBusy===r.id?"A guardar…":"★ Avaliar serviço"}</button>}{!clientSide&&["accepted","scheduled"].includes(r.status)&&<button disabled={completeBusy===r.id} onClick={()=>void completeService(r.id)}>{completeBusy===r.id?"A actualizar…":"✓ Marcar como concluído"}</button>}
     </div>
     {clientSide&&<p className="request-followup-note">{r.status==="requested"?"O pedido foi enviado e o profissional recebeu uma notificação. Se demorar, pode ligar, enviar WhatsApp ou escrever no chat.":r.status==="completed"?"O serviço foi concluído. Partilhe a sua avaliação para ajudar outros clientes.":"Pode acompanhar a conversa e combinar os detalhes directamente com o profissional."}</p>}
    </article>
   }):<p className="empty">{isProvider?"Ainda não recebeu pedidos. Quando um cliente solicitar um serviço, o pedido aparecerá aqui.":"Ainda não enviou pedidos. Explore os profissionais e escolha Solicitar serviço."}</p>}</div>
  </section>;
 }
 return <section className="hub-panel"><div className="hub-head"><div><p className="eyebrow">MENSAGENS</p><h2>Conversas</h2><span>Fale directamente com clientes e profissionais, sem sair do Djoba MZ.</span></div>{isProvider&&<a className="hub-link" href="/pedidos">Pedidos</a>}</div><div className="conversation-inbox">{conversations.length?conversations.map((c:any)=>{const request=c.request,other=isProvider?request?.client?.full_name||"Cliente":request?.provider?.full_name||request?.service||"Prestador";return <div className="conversation-row" key={c.id}><a href={"/?chat="+c.id+"&request="+c.request_id} className="conversation-main"><span className="conversation-avatar">{other.charAt(0).toUpperCase()}</span><span><b>{other}</b><small>{request?.service??"Pedido"} · {c.last_body||"Conversa pronta para começar"}</small></span></a><span className="conversation-meta">{c.unread_count>0&&<em className="notification-badge">{c.unread_count>99?"99+":c.unread_count}</em>}<i>{c.message_count} mensagens</i></span></div>}):<p className="empty">As conversas dos seus pedidos aparecerão aqui. Pode falar directamente com a outra pessoa assim que enviar um pedido.</p>}</div></section>;
}
