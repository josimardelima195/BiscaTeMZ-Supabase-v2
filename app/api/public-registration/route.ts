import {monthlyPrice} from "@/lib/monthly";
import {registrationErrors} from "@/lib/registration";
import { adminSupabase } from "@/lib/supabase-server";
import { normaliseProviderLocation } from "@/lib/location";
const docKinds = new Set(["bi_front","bi_back","certificate","licence","nuit","criminal_record"]);
function preliminaryReview(file: File, kind: string) {
  const isSupported = file.type.startsWith("image/") || file.type === "application/pdf";
  if (!isSupported || file.size < 12 * 1024) return { status: "fail", score: 0, notes: "Ficheiro vazio, demasiado pequeno ou formato não suportado." };
  if (kind === "bi_front" || kind === "bi_back") return { status: "review", score: 60, notes: "Imagem recebida. Frente e verso serão comparados e a autenticidade deve ser confirmada pelo administrador; elementos visuais isolados não provam autenticidade." };
  return { status: "pass", score: 80, notes: "Ficheiro recebido e legível para revisão administrativa." };
}
export async function POST(request: Request) {
  const uploaded:Record<string,string[]>={}
  const track=(bucket:string,path:string)=>{(uploaded[bucket]??=[]).push(path)}
  let userId: string | null = null; let stage = "início";
  try {
    stage = "ler formulário"; const form = await request.formData(); const data = JSON.parse(String(form.get("data") ?? "{}")) as Record<string,string>;
    const photo = form.get("photo"); const docs = form.getAll("documents").filter((x): x is File => x instanceof File); const types = String(form.get("documentTypes") ?? "").split("|");
    const issue=Object.values(registrationErrors(data,true))[0];
    if(issue)return Response.json({error:issue},{status:400});
    for(const field of ["category","province","bio","district","name"])data[field]=data[field].trim();
    if(["Outro","Outros serviços"].includes(data.category))data.category=data.customCategory.trim().replace(/\s+/g," ")
    const work=form.getAll("portfolio").filter((item):item is File=>item instanceof File)
    if(work.length>5||work.some(f=>!f.size||f.size>8388608||!/^image\/(jpeg|png|webp)$/.test(f.type)))return Response.json({error:"Envie até cinco fotos de trabalhos em JPG, PNG ou WebP."},{status:400})
    data.price=data.price.replace(",",".");
    if (!(photo instanceof File) || !/^image\/(jpeg|png|webp)$/.test(photo.type) || photo.size===0 || photo.size > 5*1024*1024) return Response.json({error:"Foto obrigatória: JPG, PNG ou WebP até 5 MB."},{status:400});
    if (types.length!==docs.length || types.some(kind=>!docKinds.has(kind)) || docs.length < 2 || !types.includes("bi_front") || !types.includes("bi_back") || docs.some(x=>!x.size||(!x.type.startsWith("image/")&&x.type!=="application/pdf")||x.size>8*1024*1024)) return Response.json({error:"Envie BI frente e verso; cada ficheiro até 8 MB."},{status:400});
    stage = "criar conta"; const db=adminSupabase();
    const price=await db.from("subscription_category_prices").select("category,monthly_price").eq("active",true);
    if(!monthlyPrice({category:data.category,is_company:data.kind==="company"},price.data??[]))return Response.json({error:"Categoria indisponível. Escolha outra categoria ou tente mais tarde."},{status:409});
    const created=await db.auth.admin.createUser({email:data.email.trim().toLowerCase(),password:String(data.password),email_confirm:true,user_metadata:{full_name:data.name.slice(0,120),role:"provider"}});
    if(created.error || !created.data.user)return Response.json({error:created.error?.message||"Não foi possível criar a conta."},{status:409});
    const id=created.data.user.id; userId=id; stage = "guardar foto de perfil"; const photoPath=`${id}/perfil-${crypto.randomUUID()}`;
    const {error:photoError}=await db.storage.from("profile-photos").upload(photoPath,photo,{contentType:photo.type,upsert:false}); if(photoError) throw photoError; track("profile-photos",photoPath);
    const {data:photoUrl}=db.storage.from("profile-photos").getPublicUrl(photoPath); const resolvedProvince=/muhala/i.test(data.district)?"Nampula":data.province;
    stage = "guardar perfil"; const {error:profileError}=await db.from("profiles").insert({id,full_name:data.name.slice(0,120),phone:`+258${data.phone.replace(/\D/g,"").slice(-9)}`,photo_url:photoUrl.publicUrl,role:"provider",city:resolvedProvince}); if(profileError) throw profileError;
    stage = "guardar dados profissionais"; const hasCoordinates=String(data.latitude||"").trim()!==""&&String(data.longitude||"").trim()!==""; const location=hasCoordinates?normaliseProviderLocation(data.province,data.district,Number(data.latitude),Number(data.longitude),Number(data.location_accuracy_meters)): {province:resolvedProvince,latitude:null,longitude:null,accuracy:null,source:"needs_confirmation",valid:false}; const {error:providerError}=await db.from("provider_profiles").insert({id,is_company:data.kind==="company",category:data.category.slice(0,80),bio:data.bio.slice(0,1200),services_offered:String(data.services_offered||"").slice(0,1200),province:location.province.slice(0,80),district:data.district.slice(0,120),starting_price:Number(data.price||0),years_experience:Number(data.experience||0),working_hours:String(data.working_hours||"").slice(0,180),availability_note:String(data.availability_note||"").slice(0,300),available:data.available !== "false",latitude:location.latitude,longitude:location.longitude,location_accuracy_meters:location.accuracy,location_source:location.source,public_contact_enabled:true}); if(providerError) throw providerError;
    stage = "iniciar período gratuito"; const {error:subscriptionError}=await db.from("provider_subscriptions").insert({provider_id:id,category:data.category,status:"trial",trial_started_at:new Date().toISOString(),trial_ends_at:new Date(Date.now()+30*24*60*60*1000).toISOString()}); if(subscriptionError) throw subscriptionError;
    stage = "guardar documentos"; const transfers=await Promise.allSettled(docs.map(async(file,i)=>{const kind=types[i];if(!docKinds.has(kind))return;const path=`${id}/${kind}/${crypto.randomUUID()}`;const up=await db.storage.from("private-documents").upload(path,file,{contentType:file.type,upsert:false});if(up.error)throw up.error;track("private-documents",path);const triage=preliminaryReview(file,kind);const row=await db.from("provider_documents").insert({provider_id:id,kind,storage_path:path,file_name:file.name.slice(0,180),automated_status:triage.status,automated_score:triage.score,automated_notes:triage.notes,analyzed_at:new Date().toISOString()});if(row.error)throw row.error;}));
    for(const t of transfers)if(t.status==="rejected")throw t.reason
    if(work.length){
      stage="guardar portfólio"
      const stamp=Date.now()
      const results=await Promise.allSettled(work.map(async(file,i)=>{
        const path=id+"/"+crypto.randomUUID()+"."+file.type.split("/")[1]
        const {error}=await db.storage.from("provider-portfolio").upload(path,file,{contentType:file.type,upsert:false})
        if(error)throw error
        track("provider-portfolio",path)
        return {provider_id:id,storage_path:path,file_name:file.name.slice(0,180),created_at:new Date(stamp-i).toISOString()}
      }))
      const rows=results.map(t=>{if(t.status==="rejected")throw t.reason;return t.value})
      const saved=await db.from("provider_portfolio").insert(rows)
      if(saved.error)throw saved.error
    }
    return Response.json({ok:true,locationSaved:location.valid,locationWarning:hasCoordinates&&!location.valid?"O GPS não foi guardado porque a precisão era insuficiente ou a posição não correspondia à província indicada. Pode actualizar a localização depois de entrar na conta.":null,message:"Cadastro enviado. Os documentos foram guardados com segurança e entram em revisão automática preliminar e validação administrativa."});
  } catch (error) { console.error("public-registration failed",{stage,error}); if(userId){
      const db=adminSupabase()
      await Promise.allSettled(Object.entries(uploaded).map(([bucket,paths])=>db.storage.from(bucket).remove(paths)))
      await db.auth.admin.deleteUser(userId)
    } return Response.json({error:`Não foi possível guardar o cadastro na etapa: ${stage}. Verifique a configuração do Supabase e tente novamente.`},{status:500}); }
}
