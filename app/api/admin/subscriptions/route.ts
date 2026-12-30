import {monthlyPrice,destinations} from "@/lib/monthly";
import {adminSupabase,currentUser} from "@/lib/supabase-server";
async function admin(request:Request){const u=await currentUser(request);if(!u)return null;const {data}=await adminSupabase().from("profiles").select("role").eq("id",u.id).maybeSingle();return data?.role==="admin"?u:null;}
export async function GET(request:Request){
 const user=await admin(request);if(!user)return Response.json({error:"Acesso administrativo recusado."},{status:403});
 const db=adminSupabase();
 const params=new URL(request.url).searchParams
 if(params.has("proof")){
  const table=params.get("test")==="1"?"subscription_test_payments":"subscription_payments"
  const {data}=await db.from(table).select("proof_storage_path").eq("id",params.get("proof")).maybeSingle()
  if(!data?.proof_storage_path)return Response.json({error:"Comprovativo não encontrado."},{status:404})
  const signed=await db.storage.from("subscription-proofs").createSignedUrl(data.proof_storage_path,300)
  return signed.data?Response.json({url:signed.data.signedUrl},{headers:{"Cache-Control":"no-store"}}):Response.json({error:"Ficheiro indisponível."},{status:503})
 }
 const results=await Promise.all([
  db.from("provider_subscriptions").select("*,profile:profiles!provider_subscriptions_provider_id_fkey(full_name,phone)").order("updated_at",{ascending:false}),
  db.from("subscription_payments").select("*,profile:profiles!subscription_payments_provider_id_fkey(full_name,phone)").order("created_at",{ascending:false}),
  db.from("subscription_test_payments").select("*,profile:profiles!subscription_test_payments_provider_id_fkey(full_name,phone)").order("created_at",{ascending:false}),
  db.rpc("djoba_paid_months"),
  db.from("subscription_category_prices").select("*").order("category"),
  db.from("subscription_settings").select("*").eq("id",true).maybeSingle(),
  db.from("provider_profiles").select("id,is_company,category,province,district,verification,subscription_public",{count:"exact"}).is("deactivated_at",null)
 ]);
 if(results.some(result=>result.error))return Response.json({error:"Não foi possível carregar os dados das mensalidades."},{status:500});
 const [{data:subs},{data:payments},{data:tests},{data:months},{data:prices},{data:settings},{count:providers,data:profiles}]=results;
 const byId=new Map((profiles??[]).map(p=>[p.id,p]));
 const rows=(subs??[]).filter(s=>byId.has(s.provider_id)).map(s=>({...s,amount:monthlyPrice(byId.get(s.provider_id)!,prices??[]),provider:byId.get(s.provider_id)})),pay=[...(payments??[]),...(tests??[]).map(t=>({...t,test:true}))].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)),now=Date.now();
 const counts={providers:providers??0,trial:rows.filter(s=>s.status==="trial"&&new Date(s.trial_ends_at).getTime()>now).length,active:rows.filter(s=>s.status==="active"&&new Date(s.current_period_end??0).getTime()>now).length,past_due:rows.filter(s=>s.status==="past_due").length,suspended:rows.filter(s=>s.status==="suspended"||s.admin_suspended).length,expired:rows.filter(s=>new Date(s.current_period_end??s.trial_ends_at).getTime()<=now).length,pending:pay.filter(p=>p.status==="pending").length,approved:pay.filter(p=>p.status==="approved").length,rejected:pay.filter(p=>p.status==="rejected").length,revenue:(months??[]).reduce((sum:number,m:any)=>sum+Number(m.total),0)};
 return Response.json({subscriptions:rows,payments:pay,months,settings,counts},{headers:{"Cache-Control":"no-store"}});
}
export async function PATCH(request:Request){
 const user=await admin(request);if(!user)return Response.json({error:"Acesso administrativo recusado."},{status:403});
 const body=await request.json().catch(()=>({})),db=adminSupabase();
 if(body.test===true&&body.id&&["approve","reject"].includes(body.action)){
  const approved=body.action==="approve",now=new Date().toISOString(),reason=String(body.reason??"").trim().slice(0,500)
  if(!approved&&reason.length<4)return Response.json({error:"Indique o motivo da rejeição."},{status:400})
  const {data,error}=await db.from("subscription_test_payments").update({status:approved?"approved":"rejected",reviewed_by:user.id,reviewed_at:now,updated_at:now,approved_at:approved?now:null,rejection_reason:approved?null:reason}).eq("id",body.id).eq("status","pending").select("id").maybeSingle()
  return error||!data?Response.json({error:"Teste já analisado ou indisponível."},{status:409}):Response.json({ok:true,test:true})
 }
 if(body.action==="approve"&&body.id){
  const {data,error}=await db.rpc("approve_subscription_payment",{p_payment_id:body.id,p_admin_id:user.id});
  if(error)return Response.json({error:error.message.includes("já analisado")?"Este comprovativo já foi analisado.":"Não foi possível aprovar o pagamento."},{status:409});
  return Response.json(data);
 }
 if(body.action==="reject"&&body.id){
  const reason=String(body.reason??"").trim().slice(0,500);if(reason.length<4)return Response.json({error:"Indique o motivo da rejeição."},{status:400});
  const {data:payment}=await db.from("subscription_payments").select("provider_id,status").eq("id",body.id).maybeSingle();
  if(!payment||payment.status!=="pending")return Response.json({error:"Comprovativo não encontrado ou já analisado."},{status:409});
  const {data:changed,error}=await db.from("subscription_payments").update({status:"rejected",rejection_reason:reason,reviewed_by:user.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",body.id).eq("status","pending").select("id").maybeSingle();
  if(!changed||error)return Response.json({error:"Não foi possível rejeitar o comprovativo."},{status:500});
  await db.from("notifications").insert({user_id:payment.provider_id,title:"Comprovativo rejeitado",body:"O comprovativo foi rejeitado: "+reason,href:"/conta#assinatura"});
  await db.from("admin_access_logs").insert({admin_id:user.id,resource_type:"subscription_payment",resource_id:body.id,action:"reject"});
  return Response.json({ok:true});
 }
 if(body.action==="settings"){
  const fields=["mpesa_number","mpesa_recipient","emola_number","emola_recipient","bank_name","bank_account_name","bank_nib","payment_instructions"];
  const values:any={id:true,updated_by:user.id,updated_at:new Date().toISOString()};
  for(const field of fields)values[field]=String(body[field]??"").trim().slice(0,240)||null;
  const valid=destinations(values)
  if(["mpesa_number","emola_number","bank_nib"].some(key=>values[key]&&!valid[key]))return Response.json({error:"Verifique os números de telemóvel ou o NIB de 21 dígitos, o banco e o titular."},{status:400})
  const {error}=await db.from("subscription_settings").upsert(values,{onConflict:"id"});
  if(error)return Response.json({error:"Não foi possível guardar os dados de pagamento."},{status:500});
  await db.from("admin_access_logs").insert({admin_id:user.id,resource_type:"subscription_settings",action:"update payment details"});
  return Response.json({ok:true});
 }
 if(body.action==="suspend"||body.action==="reactivate"){
  if(!body.provider_id)return Response.json({error:"Prestador inválido."},{status:400});
  const suspended=body.action==="suspend";
  const {error}=await db.from("provider_subscriptions").update({admin_suspended:suspended,status:suspended?"suspended": "active",admin_suspension_reason:suspended?String(body.reason??"Suspensão administrativa").slice(0,300):null,suspended_at:suspended?new Date().toISOString():null,updated_at:new Date().toISOString()}).eq("provider_id",body.provider_id);
  if(error)return Response.json({error:"Não foi possível alterar o estado."},{status:500});
  await db.from("provider_profiles").update({subscription_public:!suspended}).eq("id",body.provider_id);
  await db.from("notifications").insert({user_id:body.provider_id,title:suspended?"Conta suspensa pela administração":"Conta reactivada",body:suspended?String(body.reason??"A administração suspendeu temporariamente o seu perfil."):"A administração reactivou o seu perfil.",href:"/conta#assinatura"});
  await db.from("admin_access_logs").insert({admin_id:user.id,resource_type:"provider_subscription",action:body.action});
  return Response.json({ok:true});
 }
 return Response.json({error:"Acção inválida."},{status:400});
}
