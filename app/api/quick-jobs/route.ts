import {jobDeadline,jobLifetime} from "@/lib/job-time";
import { adminSupabase, currentUser } from "@/lib/supabase-server";

export async function GET() {
  const db = adminSupabase();
  const { data, error } = await db.from("quick_jobs").select("id,owner_id,title,details,category,budget,currency,mode,location,preferred_at,status,created_at,expires_at,photo_path").eq("status", "open").gt("created_at",new Date(Date.now()-jobLifetime).toISOString()).order("created_at", { ascending: false }).limit(60);
  if (error) return Response.json({ error: "Não foi possível carregar os trabalhos rápidos." }, { status: 500 });
  const now = Date.now();
  const visible = (data ?? []).filter((job: any) => jobDeadline(job)>now);
  const ownerIds = [...new Set(visible.map((job: any) => job.owner_id).filter(Boolean))];
  const owners = ownerIds.length ? await db.from("profiles").select("id,full_name,photo_url,city").in("id", ownerIds) : { data: [] as any[] };
  const ownerMap = new Map((owners.data ?? []).map((owner: any) => [owner.id, owner]));
  return Response.json({ jobs: visible.map((job: any) => ({ ...job, photo_url: job.photo_path ? db.storage.from("quick-job-photos").getPublicUrl(job.photo_path).data.publicUrl : null, owner: ownerMap.get(job.owner_id) ?? null })) });
}

export async function POST(request: Request) {
  const user = await currentUser(request);
  if (!user) return Response.json({ error: "Entre na sua conta para lançar um trabalho rápido." }, { status: 401 });
  const contentType = request.headers.get("content-type") ?? "";
  const form = contentType.includes("multipart/form-data") ? await request.formData() : null;
  const body: Record<string, FormDataEntryValue | string> = form ? Object.fromEntries(form.entries()) : await request.json().catch(() => ({}));
  const title = String(body.title ?? "").trim();
  const details = String(body.details ?? "").trim();
  const category = String(body.category ?? "Outro").trim().slice(0, 80) || "Outro";
  const mode = body.mode === "online" ? "online" : "presencial";
  const location = String(body.location ?? "").trim().slice(0, 180) || null;
  const budget = body.budget === "" || body.budget == null ? null : Number(body.budget);
  if (title.length < 5 || title.length > 120) return Response.json({ error: "Escreva um título entre 5 e 120 caracteres." }, { status: 400 });
  if (details.length < 10 || details.length > 1800) return Response.json({ error: "Descreva o trabalho entre 10 e 1800 caracteres." }, { status: 400 });
  if (budget !== null && (!Number.isFinite(budget) || budget < 0)) return Response.json({ error: "Indique um valor válido em meticais." }, { status: 400 });
  const preferredAt = body.preferredAt ? new Date(String(body.preferredAt)) : null;
  if (body.preferredAt && Number.isNaN(new Date(String(body.preferredAt)).getTime())) return Response.json({ error: "Indique uma data ou horário válido." }, { status: 400 });
  const db = adminSupabase();
  let photo_path: string | null = null;
  const photo = form?.get("photo");
  if (photo instanceof File && photo.size > 0) {
    if (!photo.type.startsWith("image/") || photo.size > 8 * 1024 * 1024) return Response.json({ error: "A fotografia deve ser JPG, PNG ou WebP e ter até 8 MB." }, { status: 400 });
    const ext = (photo.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    photo_path = `${user.id}/${crypto.randomUUID()}.${ext}`;
    const uploaded = await db.storage.from("quick-job-photos").upload(photo_path, Buffer.from(await photo.arrayBuffer()), { contentType: photo.type, upsert: false });
    if (uploaded.error) return Response.json({ error: "Não foi possível guardar a fotografia." }, { status: 500 });
  }
  const { data, error } = await db.from("quick_jobs").insert({ owner_id: user.id, title, details, category, budget, mode, location, preferred_at: preferredAt?.toISOString()??null, photo_path, expires_at: new Date(Date.now() + jobLifetime).toISOString() }).select("id,title,details,category,budget,currency,mode,location,preferred_at,status,created_at,expires_at,photo_path").single();
  if (error) return Response.json({ error: "Não foi possível publicar o trabalho rápido." }, { status: 500 });
  return Response.json({ job: { ...data, owner_id: user.id, photo_url: photo_path ? db.storage.from("quick-job-photos").getPublicUrl(photo_path).data.publicUrl : null }, message: "Trabalho rápido publicado para a comunidade." }, { status: 201 });
}

export async function PATCH(request:Request){
 const user=await currentUser(request)
 if(!user)return Response.json({error:"Entre para continuar."},{status:401})
 const {id,action}=await request.json().catch(()=>null)??{}
 if(typeof id!=="string"||!["close","offer"].includes(action))
  return Response.json({error:"Acção inválida."},{status:400})
 const db=adminSupabase()
 const {data:job}=await db.from("quick_jobs").select("id,title,owner_id,created_at,expires_at").eq("id",id).eq("status","open").maybeSingle()
 if(!job||jobDeadline(job)<=Date.now())return Response.json({error:"Este trabalho já não está disponível."},{status:404})
 if(action==="close"){
  if(user.id!==job.owner_id)return Response.json({error:"Só o autor pode encerrar este trabalho."},{status:403})
  const {error}=await db.from("quick_jobs").update({status:"closed"}).eq("id",id).eq("owner_id",user.id)
  if(error)return Response.json({error:"Não foi possível encerrar o trabalho."},{status:500})
  return Response.json({ok:true})
 }
 const {data:profile}=await db.from("provider_profiles").select("id").eq("id",user.id)
  .eq("verification","approved").eq("subscription_public",true).is("deactivated_at",null).maybeSingle()
 if(!profile||job.owner_id===user.id)return Response.json({error:"É necessário um perfil profissional aprovado e activo."},{status:403})
 // A single notification for each provider and job, including when the user retries.
 const {createHash}=await import("node:crypto")
 const noticeId=createHash("sha256").update("quick-job/"+job.id+"/"+user.id).digest("hex").slice(0,32)
 const {data:person}=await db.from("profiles").select("full_name").eq("id",user.id).maybeSingle()
 const {error}=await db.from("notifications").upsert({
  id:noticeId,user_id:job.owner_id,title:"Ajuda disponível · "+job.title,
  body:(person?.full_name||"Um profissional")+" pode ajudar. Abra o perfil para entrar em contacto.",
  href:"/prestador/"+user.id
 },{onConflict:"id",ignoreDuplicates:true})
 if(error)return Response.json({error:"Não foi possível avisar o autor."},{status:500})
 return Response.json({ok:true})
}
