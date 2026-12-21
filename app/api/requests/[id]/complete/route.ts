import {adminSupabase,currentUser} from "@/lib/supabase-server";
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
 const user=await currentUser(request),{id}=await params;
 if(!user)return Response.json({error:"Não autorizado."},{status:401});
 const db=adminSupabase(),{data:row}=await db.from("service_requests").select("id,client_id,provider_id,status,service").eq("id",id).maybeSingle();
 if(!row)return Response.json({error:"Pedido não encontrado."},{status:404});
 const {data:profile}=await db.from("profiles").select("role").eq("id",user.id).maybeSingle();
 if(row.provider_id!==user.id&&profile?.role!=="admin")return Response.json({error:"Apenas o prestador responsável pode marcar este serviço como concluído."},{status:403});
 if(!["accepted","scheduled"].includes(row.status))return Response.json({error:"Este pedido não pode ser concluído neste estado."},{status:409});
 const {error}=await db.from("service_requests").update({status:"completed"}).eq("id",id).in("status",["accepted","scheduled"]);
 if(error)return Response.json({error:"Não foi possível concluir o serviço."},{status:500});
 const {count}=await db.from("service_requests").select("id",{count:"exact",head:true}).eq("provider_id",row.provider_id).eq("status","completed");
 await db.from("provider_profiles").update({completed_services:count??0}).eq("id",row.provider_id);
 await db.from("notifications").insert({user_id:row.client_id,title:"Serviço concluído",body:"O prestador marcou o pedido de "+row.service+" como concluído. Pode deixar uma avaliação.",href:"/pedidos"});
 await db.from("notifications").insert({user_id:row.provider_id,title:"Serviço concluído",body:"O pedido foi marcado como concluído. Obrigado por utilizar o Djoba MZ.",href:"/pedidos"});
 return Response.json({ok:true});
}
