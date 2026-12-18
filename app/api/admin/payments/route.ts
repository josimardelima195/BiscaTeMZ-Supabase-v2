import {adminSupabase,currentUser} from "@/lib/supabase-server";
async function requireAdmin(request:Request){const user=await currentUser(request);if(!user)return null;const {data}=await adminSupabase().from("profiles").select("role").eq("id",user.id).maybeSingle();return data?.role==="admin"?user:null;}
export async function GET(request:Request){
 const user=await requireAdmin(request);if(!user)return Response.json({error:"Acesso administrativo recusado."},{status:403});
 const db=adminSupabase();
 const {data,error}=await db.from("service_payments").select("*,request:service_requests!service_payments_request_id_fkey(service,details,client_id,provider_id),payer:profiles!service_payments_payer_id_fkey(full_name,phone),provider_profile:profiles!service_payments_provider_id_fkey(full_name,phone)").order("created_at",{ascending:false});
 if(error)return Response.json({error:"Não foi possível carregar o histórico de transacções."},{status:500});
 const payments=await Promise.all((data??[]).map(async payment=>({ ...payment,proof_url:payment.proof_storage_path?(await db.storage.from("private-documents").createSignedUrl(payment.proof_storage_path,900)).data?.signedUrl??null:null })));
 return Response.json({payments,read_only:true});
}
export async function PATCH(_request:Request){
 return Response.json({error:"A gestão de pagamentos individuais foi descontinuada. Este ecrã é apenas histórico."},{status:410});
}
