import {adminSupabase,currentUser} from "@/lib/supabase-server";
function validMozambiqueGps(latitude:number,longitude:number,accuracy:number){
 return Number.isFinite(latitude)&&Number.isFinite(longitude)&&Number.isFinite(accuracy)&&latitude>=-27.6&&latitude<=-9.5&&longitude>=30&&longitude<=41.7&&accuracy>0&&accuracy<=150;
}
export async function POST(request:Request){
 const user=await currentUser(request);if(!user)return Response.json({error:"Entre na sua conta para pedir um serviço."},{status:401});
 let body:any={},photo:File|null=null;
 try{
  if((request.headers.get("content-type")??"").includes("multipart/form-data")){
   const form=await request.formData();body=JSON.parse(String(form.get("data")??"{}"));const candidate=form.get("photo");if(candidate instanceof File&&candidate.size>0)photo=candidate;
  }else body=await request.json();
 }catch{return Response.json({error:"Não foi possível ler os dados do pedido."},{status:400});}
 const service=String(body.service??"").trim(),details=String(body.details??"").trim(),addressArea=String(body.addressArea??"").trim(),mode=body.mode==="online"?"online":"presencial",preferredAt=new Date(body.preferredAt);
 if(!body.providerId||service.length<2||details.length<5||details.length>1500||addressArea.length<2||addressArea.length>200||!body.preferredAt||Number.isNaN(preferredAt.getTime()))return Response.json({error:"Descreva o serviço, o problema, a zona e a data/hora pretendida."},{status:400});
 if(photo&&(photo.size>8*1024*1024||!["image/jpeg","image/png","image/webp"].includes(photo.type)))return Response.json({error:"A fotografia deve ser JPG, PNG ou WebP e ter até 8 MB."},{status:400});
 const db=adminSupabase();
 const {data:provider}=await db.from("provider_profiles").select("id,verification,available,subscription_public,deactivated_at,public_contact_enabled").eq("id",body.providerId).maybeSingle();
 if(!provider||provider.verification!=="approved"||!provider.available||!provider.subscription_public||provider.deactivated_at)return Response.json({error:"Este profissional não está disponível para novos pedidos."},{status:409});
 const latitude=Number(body.serviceLatitude),longitude=Number(body.serviceLongitude),accuracy=Number(body.locationAccuracyMeters);
 const hasValidGps=body.serviceLatitude!==null&&body.serviceLatitude!==undefined&&validMozambiqueGps(latitude,longitude,accuracy);
 const inserted=await db.from("service_requests").insert({
  client_id:user.id,provider_id:body.providerId,service:service.slice(0,100),details:details.slice(0,1500),
  address_area:addressArea,service_mode:mode,preferred_at:preferredAt.toISOString(),
  service_latitude:hasValidGps?latitude:null,service_longitude:hasValidGps?longitude:null,
  location_accuracy_meters:hasValidGps?accuracy:null
 }).select().single();
 if(inserted.error)return Response.json({error:"Não foi possível guardar o pedido. Tente novamente."},{status:500});
 const row=inserted.data;let photoPath:string|null=null;
 if(photo){
  const extension=photo.type==="image/png"?"png":photo.type==="image/webp"?"webp":"jpg";
  photoPath=row.id+"/"+user.id+"/"+crypto.randomUUID()+"."+extension;
  const upload=await db.storage.from("service-request-photos").upload(photoPath,Buffer.from(await photo.arrayBuffer()),{contentType:photo.type,upsert:false});
  if(upload.error){await db.from("service_requests").delete().eq("id",row.id);return Response.json({error:"O pedido não foi enviado porque a fotografia não pôde ser guardada."},{status:500});}
  const attachment=await db.from("service_request_attachments").insert({request_id:row.id,uploaded_by:user.id,storage_path:photoPath,file_name:photo.name.slice(0,180),mime_type:photo.type,size_bytes:photo.size});
  if(attachment.error){await db.storage.from("service-request-photos").remove([photoPath]);await db.from("service_requests").delete().eq("id",row.id);return Response.json({error:"Não foi possível guardar a fotografia do pedido."},{status:500});}
 }
 const createdConversation=await db.from("conversations").insert({request_id:row.id}).select("id").single();
 const conversationId:string|null=createdConversation.data?.id??null;
 if(!conversationId){if(photoPath)await db.storage.from("service-request-photos").remove([photoPath]);await db.from("service_requests").delete().eq("id",row.id);return Response.json({error:"O pedido não foi enviado porque não foi possível abrir a conversa com o profissional."},{status:500});}
 const members=await db.from("conversation_members").upsert([{conversation_id:conversationId,user_id:user.id},{conversation_id:conversationId,user_id:provider.id}],{onConflict:"conversation_id,user_id",ignoreDuplicates:true});
 if(members.error){await db.from("conversations").delete().eq("id",conversationId);if(photoPath)await db.storage.from("service-request-photos").remove([photoPath]);await db.from("service_requests").delete().eq("id",row.id);return Response.json({error:"O pedido não foi enviado porque não foi possível preparar a conversa privada."},{status:500});}
 const intro="Novo pedido enviado pelo Djoba MZ\\nServiço: "+service+"\\nDescrição: "+details+"\\nLocal: "+addressArea+"\\nModalidade: "+(mode==="online"?"Online":"Presencial")+"\\nData pretendida: "+preferredAt.toLocaleString("pt-MZ",{timeZone:"Africa/Maputo"})+(photo?"\\nFoi anexada uma fotografia do problema.":"")+(hasValidGps?"\\nA localização GPS do serviço foi partilhada com precisão de ±"+Math.round(accuracy)+" m.":"");
 await db.from("messages").insert({conversation_id:conversationId,sender_id:user.id,body:intro.slice(0,2000),expires_at:new Date(Date.now()+30*24*60*60*1000).toISOString()});
 await db.from("notifications").insert({user_id:provider.id,title:"Novo pedido de serviço",body:"Recebeu um pedido de "+service+" de um cliente. Abra Pedidos para consultar os detalhes e a fotografia.",href:"/pedidos"});
 await db.from("notifications").insert({user_id:user.id,title:"Pedido enviado com sucesso",body:"O seu pedido de "+service+" foi enviado. Pode acompanhar o estado e contactar o profissional em Pedidos.",href:"/pedidos"});
 return Response.json({request:row,conversationId,message:"Pedido enviado com sucesso. O prestador foi notificado."},{status:201});
}
export async function GET(request:Request){
 const user=await currentUser(request);if(!user)return Response.json({error:"Não autorizado"},{status:401});
 const db=adminSupabase();
 const {data,error}=await db.from("service_requests").select("*,client:profiles!service_requests_client_id_fkey(full_name,photo_url,phone),provider:profiles!service_requests_provider_id_fkey(full_name,photo_url,phone),conversation:conversations(id),reviews(rating)").or("client_id.eq."+user.id+",provider_id.eq."+user.id).order("created_at",{ascending:false});
 if(error)return Response.json({error:"Não foi possível carregar os pedidos."},{status:500});
 const rows=data??[],ids=rows.map((r:any)=>r.id),providerIds=[...new Set(rows.map((r:any)=>r.provider_id))];
 const [privacy,attachments]=await Promise.all([
  providerIds.length?db.from("provider_profiles").select("id,public_contact_enabled").in("id",providerIds):Promise.resolve({data:[] as any[]}),
  ids.length?db.from("service_request_attachments").select("*").in("request_id",ids).order("created_at",{ascending:false}):Promise.resolve({data:[] as any[]})
 ]);
 const publicContacts=new Set((privacy.data??[]).filter((p:any)=>p.public_contact_enabled).map((p:any)=>p.id));
 const attachmentRows=await Promise.all((attachments.data??[]).map(async(a:any)=>{
  const signed=await db.storage.from("service-request-photos").createSignedUrl(a.storage_path,600);
  const {storage_path:_storagePath,...safeAttachment}=a;return {...safeAttachment,url:signed.data?.signedUrl??null};
 }));
 const byRequest=new Map<string,any[]>();
 for(const a of attachmentRows)byRequest.set(a.request_id,[...(byRequest.get(a.request_id)??[]),a]);
 const requests=rows.map((row:any)=>{
  const conversation=Array.isArray(row.conversation)?row.conversation[0]:row.conversation;
  return {...row,reviews:Array.isArray(row.reviews)?row.reviews:row.reviews?[row.reviews]:[],conversation,attachments:byRequest.get(row.id)??[],
   client_phone:row.provider_id===user.id?row.client?.phone??null:null,
   provider_phone:row.client_id===user.id&&publicContacts.has(row.provider_id)?row.provider?.phone??null:null,
   map_url:row.service_latitude!=null&&row.service_longitude!=null?"https://www.google.com/maps?q="+row.service_latitude+","+row.service_longitude:null,
   client:row.client?{full_name:row.client.full_name,photo_url:row.client.photo_url}:null,
   provider:row.provider?{full_name:row.provider.full_name,photo_url:row.provider.photo_url}:null};
 });
 return Response.json({requests});
}
