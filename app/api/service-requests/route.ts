import {adminSupabase,currentUser} from "@/lib/supabase-server";
export async function POST(request:Request){
 const user=await currentUser(request);if(!user)return Response.json({error:"Entre na sua conta para pedir um serviço."},{status:401});
 const body=await request.json().catch(()=>({}));
 if(!body.providerId||!body.service||!body.details||!body.addressArea||!body.preferredAt)return Response.json({error:"Preencha o problema, modalidade, local e horário."},{status:400});
 const db=adminSupabase();
 const {data:provider}=await db.from("provider_profiles").select("id,verification,available,subscription_public,deactivated_at").eq("id",body.providerId).maybeSingle();
 if(!provider||provider.verification!=="approved"||!provider.available||!provider.subscription_public||provider.deactivated_at)return Response.json({error:"Este profissional não está disponível para novos pedidos."},{status:409});
 const {data,error}=await db.from("service_requests").insert({client_id:user.id,provider_id:body.providerId,service:String(body.service).slice(0,100),details:String(body.details).slice(0,1500),address_area:String(body.addressArea).slice(0,200),service_mode:body.mode==="online"?"online":"presencial",preferred_at:body.preferredAt}).select().single();
 if(error)return Response.json({error:"Não foi possível enviar o pedido."},{status:500});
 await db.from("notifications").insert({user_id:body.providerId,title:"Novo pedido de serviço",body:"Recebeu um pedido: "+data.service,href:"/pedidos"});
 return Response.json({request:data},{status:201});
}
export async function GET(request:Request){
 const user=await currentUser(request);if(!user)return Response.json({error:"Não autorizado"},{status:401});
 const db=adminSupabase();
 const {data,error}=await db.from("service_requests").select("*,client:profiles!service_requests_client_id_fkey(full_name,photo_url,phone),provider:profiles!service_requests_provider_id_fkey(full_name,photo_url,phone),conversation:conversations(id),payment:service_payments(id,status,gross_amount,provider_amount,proof_uploaded_at,confirmed_at)").or(`client_id.eq.${user.id},provider_id.eq.${user.id}`).order("created_at",{ascending:false});
 if(error)return Response.json({error:"Não foi possível carregar os pedidos."},{status:500});
 const providerIds=[...new Set((data??[]).map((r:any)=>r.provider_id))];
 const {data:privacy}=providerIds.length?await db.from("provider_profiles").select("id,public_contact_enabled").in("id",providerIds):{data:[] as any[]};
 const publicContacts=new Set((privacy??[]).filter((p:any)=>p.public_contact_enabled).map((p:any)=>p.id));
 const requests=(data??[]).map((row:any)=>{const accepted=["accepted","scheduled","completed"].includes(row.status);return {...row,client_phone:accepted?row.client?.phone??null:null,provider_phone:row.client_id===user.id&&publicContacts.has(row.provider_id)?row.provider?.phone??null:accepted?row.provider?.phone??null:null,client:row.client?{full_name:row.client.full_name,photo_url:row.client.photo_url}:null,provider:row.provider?{full_name:row.provider.full_name,photo_url:row.provider.photo_url}:null};});
 return Response.json({requests});
}
