import {adminSupabase,currentUser} from "@/lib/supabase-server";
export async function GET(request:Request,{params}:{params:Promise<{requestId:string}>}){
 const user=await currentUser(request),{requestId}=await params;
 if(!user)return Response.json({error:"Entre na sua conta."},{status:401});
 const db=adminSupabase(),{data:row}=await db.from("service_payments").select("id,status,gross_amount,provider_amount,confirmed_at").eq("request_id",requestId).maybeSingle();
 const {data:r}=await db.from("service_requests").select("client_id,provider_id").eq("id",requestId).maybeSingle();
 if(!r||(r.client_id!==user.id&&r.provider_id!==user.id))return Response.json({error:"Registo não encontrado."},{status:404});
 return Response.json({legacy_record:row,notice:"Os pagamentos individuais foram descontinuados. Os clientes utilizam o Djoba MZ gratuitamente; apenas os prestadores pagam uma assinatura mensal."});
}
export async function POST(_request:Request){
 return Response.json({error:"Os pagamentos individuais foram descontinuados. Os clientes utilizam o Djoba MZ gratuitamente; apenas os prestadores pagam uma assinatura mensal."},{status:410});
}
