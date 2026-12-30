import { adminSupabase,currentUser } from "@/lib/supabase-server";
async function requireAdmin(request:Request){const user=await currentUser(request);if(!user)return null;const {data}=await adminSupabase().from("profiles").select("role").eq("id",user.id).maybeSingle();return data?.role==="admin"?user:null;}

export async function GET(request:Request){
 const user=await requireAdmin(request);
 if(!user)return Response.json({error:"Acesso administrativo recusado."},{status:403});
 const db=adminSupabase();
 const count=(table:string)=>db.from(table).select("*",{count:"exact",head:true});
 const results=await Promise.all([
   count("profiles").eq("role","client"),
   count("service_requests"),
   count("service_requests").in("status",["accepted","scheduled"]),
   count("service_requests").eq("status","completed"),
   count("subscription_payments").eq("status","pending"),
   count("provider_subscriptions").eq("status","active").gt("current_period_end",new Date().toISOString()),
   count("provider_subscriptions").eq("status","trial").gt("trial_ends_at",new Date().toISOString()),
   count("provider_profiles").eq("verification","approved").eq("subscription_public",true).is("deactivated_at",null),
   db.from("service_requests").select("id,service,status,created_at").order("created_at",{ascending:false}).limit(6),
   count("subscription_test_payments").eq("status","pending")
 ]);
 if(results.some(r=>r.error))return Response.json({error:"Não foi possível consultar as estatísticas."},{status:500});
 const [clients,totalRequests,inProgress,completed,pending,active,trial,visible]=results.map(r=>r.count);
 return Response.json({summary:{clients,totalRequests,inProgress,completed,pending:(pending??0)+(results[9].count??0),active,trial,visible},requests:results[8].data});
}
