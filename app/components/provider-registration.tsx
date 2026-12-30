"use client";
import {prepareRegistration} from "@/lib/registration-files";
import {useState,useEffect} from "react";
import {categories,sectors,provinces,registrationErrors,wordCount} from "@/lib/registration";
import {getPreciseLocation} from "@/lib/location";
const groups=[
 ["Construção e reparações",categories.slice(0,8)],["Transportes",categories.slice(8,10)],
 ["Cuidados e alimentação",categories.slice(10,14)],["Imagem e tecnologia",categories.slice(14,17)],
 ["Ensino e saúde",categories.slice(17,22)],["Serviços especializados",categories.slice(22)]
] as const;
export default function ProviderRegistration({close,initialCompany,client}:{client:()=>void;close:()=>void;initialCompany:boolean}){
 const [work,setWork]=useState<File[]>([])
 const [previews,show]=useState<string[]>([])
 useEffect(()=>{const urls=work.map(file=>URL.createObjectURL(file));show(urls);return()=>urls.forEach(url=>URL.revokeObjectURL(url))},[work])
 const [done,setDone]=useState(false);
const [attempted,setAttempted]=useState(false);const [step,setStep]=useState(1),[busy,setBusy]=useState(false),[geoBusy,setGeoBusy]=useState(false),[uploadStage,setUploadStage]=useState(""),[msg,setMsg]=useState(""),[data,setData]=useState({kind:initialCompany?"company":"person",name:"",phone:"",email:"",password:"",province:"",district:"",category:"",customCategory:"",bio:"",services_offered:"",working_hours:"",availability_note:"",available:"true",price:"",experience:"",latitude:"",longitude:"",location_accuracy_meters:""}),[photo,setPhoto]=useState<File|null>(null),[docs,setDocs]=useState<Record<string,File>>({});const set=(key:string,value:string)=>setData(current=>({...current,[key]:value,...(key==="district"&&/muhala/i.test(value)?{province:"Nampula"}:{})}));const useLocation=async()=>{setGeoBusy(true);try{const p=await getPreciseLocation({maxAccuracyMeters:150,timeoutMs:10000});set("latitude",String(p.latitude));set("longitude",String(p.longitude));set("location_accuracy_meters",String(p.accuracy));setMsg("");}catch(e){set("latitude","");set("longitude","");set("location_accuracy_meters","");setMsg(e instanceof Error?e.message:"Não foi possível obter uma posição GPS precisa. Pode continuar e indicar a sua zona.");}finally{setGeoBusy(false)}};const errors=registrationErrors(data,true);

 const company=data.kind==="company";
 const personal=["name","phone","email","password","province","district"];
 const issue=Object.keys(errors).find(k=>step===3||personal.includes(k)===(step===1));
 useEffect(()=>{const previous=document.body.style.overflow;document.body.style.overflow="hidden";return()=>{document.body.style.overflow=previous}},[]);
 useEffect(()=>{
  const view=window.visualViewport;
  const fit=()=>document.documentElement.style.setProperty("--wizard-height",(view?.height||window.innerHeight)+"px");
  fit();view?.addEventListener("resize",fit);
  return ()=>{view?.removeEventListener("resize",fit);document.documentElement.style.removeProperty("--wizard-height")};
 },[]);
 function go(n:number){setMsg("");setAttempted(false);setStep(n)}
 function check(){
   setAttempted(true);
   if(!issue)return true;
   if(step===3)setStep(personal.includes(issue)?1:2);
   requestAnimationFrame(()=>document.getElementById("reg-"+issue)?.focus());
   return false;
 }
async function submit(){if(!check())return;if(!photo||!docs.bi_front||!docs.bi_back){setMsg("A imagem do perfil e os dois lados do BI são obrigatórios.");return;}const all=[photo,docs.bi_front,docs.bi_back,...Object.values(docs),...work];if(all.some(file=>!file?.size||(!file.type.startsWith("image/")&&file.type!=="application/pdf"))){setMsg("Seleccione imagens ou PDF válidos para os documentos.");return;}if(!["image/jpeg","image/png","image/webp"].includes(photo.type)){setMsg("A fotografia deve estar em JPG, PNG ou WebP.");return;}if(all.some(file=>file.size>8*1024*1024)){setMsg("Cada ficheiro deve ter no máximo 8 MB.");return;}if(photo.size>5*1024*1024){setMsg("A foto de perfil deve ter no máximo 5 MB.");return;}setBusy(true);setMsg("");setUploadStage("A preparar os ficheiros…");const controller=new AbortController();const timer=window.setTimeout(()=>controller.abort(),90000);try{const f=await prepareRegistration(data,photo,docs,work);setUploadStage("A enviar o cadastro…");const r=await fetch("/api/public-registration",{method:"POST",body:f,signal:controller.signal});setUploadStage("A confirmar o cadastro…");const j=await r.json().catch(()=>({error:"O servidor devolveu uma resposta inválida."}));if(!r.ok)throw new Error(j.error||`Erro do servidor (${r.status})`);setDone(true);setMsg("Cadastro enviado com sucesso. Aguarde a análise no painel administrativo."+(j.locationWarning?" "+j.locationWarning:""));setUploadStage("");}catch(error){setUploadStage("");setMsg(error instanceof DOMException&&error.name==="AbortError"?"O envio demorou mais de 90 segundos. Verifique a ligação e tente novamente; nenhum dado deve ser reenviado sem confirmação.":error instanceof Error?error.message:"Não foi possível enviar o cadastro. Tente novamente.");}finally{window.clearTimeout(timer);setBusy(false);}}
 function input(k:keyof typeof data,label:string,placeholder="",type="text"){
  return <label>{label}<input type={type} id={"reg-"+k} aria-invalid={attempted&&!!errors[k]} placeholder={placeholder} value={data[k]} maxLength={k==="phone"?9:k==="experience"?2:undefined} inputMode={k==="phone"||k==="experience"?"numeric":k==="price"?"decimal":undefined} onChange={e=>set(k,e.target.value)}/></label>
 }
 function upload(k:string,title:string){
  const file=k==="photo"?photo:docs[k];
  return <label className="mz-file"><span>{file?"✓":"+"}</span><div>{title}<small>{file?.name||(k==="photo"?"JPG, PNG ou WebP · até 5 MB":"Imagem ou PDF · até 8 MB")}</small></div>
  <input type="file" accept={k==="photo"?"image/jpeg,image/png,image/webp":"image/*,application/pdf"} onChange={e=>{
   const item=e.target.files?.[0];if(!item)return;
   if(k==="photo")setPhoto(item);else setDocs(prev=>({...prev,[k]:item}));setMsg("")
  }}/></label>
 }
 return <div className="mz-shade"><form role="dialog" aria-modal="true" aria-label="Cadastro de serviços" className="mz-wizard" noValidate onSubmit={e=>{e.preventDefault();if(busy||done)return;if(step===3)void submit();else if(check())go(step+1)}}>
 <div className="mz-head"><div><small>DJOBAJÁ　 /　{done?"ENVIADO":step+" DE 3"}</small><button type="button" disabled={busy} aria-label="Fechar" onClick={close}>×</button></div>
 <h2>{done?"Cadastro recebido":step===1?"Criar perfil":step===2?company?"Actividade da empresa":"O seu trabalho":"Imagens e documentos"}</h2>
 {!done&&<div className="mz-track">{["Dados","Serviços","Documentos"].map((v,i)=><span key={v} className={step>i?"reached":""} aria-current={step===i+1?"step":undefined}>{v}</span>)}</div>}</div>
 <div className="mz-fields" key={step+String(done)}>
 {done?<p>{msg}</p>:step===1?<>
 <div className="mz-switch">{["person","company"].map((kind,i)=><button type="button" key={kind} aria-pressed={kind===data.kind} onClick={()=>{if(kind!==data.kind){setData(prev=>({...prev,kind,category:"",customCategory:"",name:""}));setWork([]);setDocs({});setPhoto(null);setAttempted(false)}}}>{i?"Empresa":"Prestador (Singular)"}</button>)}</div>
 <button type="button" style={{background:"none",border:0,color:"#076b50",fontWeight:700,minHeight:40}} onClick={client}>Quero cadastrar-me como cliente</button>
 {input("name",company?"Nome da empresa":"Nome completo",company?"Ex. Horizonte Eventos, Lda":"Nome e apelido")}
 {input("phone","Contacto público","9 dígitos, sem +258","tel")}
 {input("email","E-mail","nome@exemplo.com","email")}
 {input("password","Palavra-passe","8 ou mais caracteres, letras e números","password")}
 <div className="mz-pair"><label>Província<select id="reg-province" value={data.province} onChange={e=>set("province",e.target.value)}><option value="">Escolha</option>{provinces.map(v=><option key={v}>{v}</option>)}</select></label>
 {input("district","Distrito ou bairro","Ex. Matola")}</div>
 <p className="mz-trial"><b>30 dias grátis.</b> Depois, {company?"a partir de 249 MT":"99 ou 149 MT conforme a profissão"} a cada 30 dias para continuar a receber pedidos. Avisamos 3 dias antes.</p>
 </>:step===2?<>
 <label>{company?"Sector de actividade":"Profissão"}<select id="reg-category" value={data.category} onChange={e=>{set("category",e.target.value);set("customCategory","");if(["Outro","Outros serviços"].includes(e.target.value))requestAnimationFrame(()=>document.getElementById("reg-customCategory")?.focus())}}>
 <option value="">{company?"Escolha o sector":"Escolha a profissão"}</option>
 {company?sectors.map(v=><option key={v}>{v}</option>):groups.map(([title,items])=><optgroup label={title} key={title}>{items.map(v=><option key={v}>{v}</option>)}</optgroup>)}</select></label>
 {["Outro","Outros serviços"].includes(data.category)&&<label>{company?"Qual é o serviço da empresa?":"Qual é a sua profissão?"}<input id="reg-customCategory" maxLength={80} placeholder={company?"Ex. Aluguer de tendas":"Ex. Afinador de pianos"} value={data.customCategory} onChange={e=>set("customCategory",e.target.value)} /></label>}
 <div className="mz-pair">{input("price","Preço inicial (MT)","0 a combinar")}{input("experience","Experiência","Anos completos")}</div>
 <label>Serviços oferecidos<textarea rows={2} id="reg-services_offered" maxLength={1200} value={data.services_offered} onChange={e=>set("services_offered",e.target.value)} placeholder={company?"Ex. Casamentos, festas e eventos empresariais":"Liste os serviços que presta"}/></label>
 <label>{company?"Sobre a empresa":"Sobre si"}<textarea rows={4} id="reg-bio" maxLength={1200} value={data.bio} onChange={e=>set("bio",e.target.value)} placeholder="Descreva a experiência, a forma de trabalhar e os resultados que oferece."/><small>{wordCount(data.bio)} palavras · {wordCount(data.bio)>=25?"Mínimo atingido ✓":"Mínimo de 25"}</small></label>
 <details><summary>Horário e disponibilidade (opcional)</summary>{input("working_hours","Horário","Segunda a sexta, 8h–17h")}{input("availability_note","Disponibilidade","Por marcação")}<label>Pedidos<select value={data.available} onChange={e=>set("available",e.target.value)}><option value="true">Disponível</option><option value="false">Indisponível</option></select></label></details>
 </>:<>
 {upload("photo",company?"Logótipo ou foto da empresa":"Fotografia de perfil")}
 <p>{company?"BI do representante da empresa":"Bilhete de identidade"} · Só a administração vê os documentos.</p>
 {upload("bi_front","BI · Frente")}{upload("bi_back","BI · Verso")}
 {upload(company?"licence":"certificate",company?"Alvará (opcional)":"Certificado (opcional)")}
 <section className="reg-work">
 <b>Trabalhos concluídos · opcional</b>
 <small>Até 5 fotos públicas. Escolha apenas trabalhos que pode mostrar. A primeira foto será a capa.</small>
 <div>{previews.map((url,i)=><button key={url} type="button" aria-label={"Remover foto "+(i+1)} disabled={busy} onClick={()=>setWork(items=>items.filter((_,n)=>n!==i))}><img src={url} alt=""/><span>×</span></button>)}</div>
 {work.length<5&&<label className="mz-file"><span>+</span>Adicionar fotos ({work.length}/5)<input type="file" multiple disabled={busy} accept="image/jpeg,image/png,image/webp" onChange={e=>{
 const items=Array.from(e.target.files||[]);e.target.value=""
 if(work.length+items.length>5)return setMsg("Escolha no máximo 5 fotografias.")
 if(items.some(f=>!["image/jpeg","image/webp","image/png"].includes(f.type)||!f.size||f.size>8388608))return setMsg("Use imagens JPG, PNG ou WebP até 8 MB cada.")
 setMsg("");setWork(prev=>[...prev,...items])
 }}/></label>}
 </section>
 <button type="button" disabled={busy||geoBusy} className="mz-geo" onClick={()=>void useLocation()}>{geoBusy?"A localizar…":data.latitude?"✓ GPS confirmado · ±"+Math.round(Number(data.location_accuracy_meters))+" m":"Usar localização actual (opcional)"}</button>
 <small>Use o GPS no local de trabalho para aparecer nas pesquisas por proximidade.</small>
 </>}
 </div>
 <div className="mz-bottom">{!done&&(msg||uploadStage||attempted&&issue)&&<p role="alert">{uploadStage||msg||(issue&&errors[issue])}</p>}
 <div>{!done&&step>1&&<button type="button" disabled={busy} onClick={()=>go(step-1)}>Voltar</button>}
 {done?<button type="button" onClick={close}>Concluir</button>:<button type="submit" disabled={busy||geoBusy}>{busy?"A enviar…":step===3?"Enviar cadastro":"Continuar →"}</button>}</div></div>
 </form></div>
}
