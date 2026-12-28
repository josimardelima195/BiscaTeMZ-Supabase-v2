import {createHash} from "node:crypto";
import {monthlyPrice,destinations} from "@/lib/monthly";
import { adminSupabase,currentUser } from "@/lib/supabase-server";
export async function GET(request:Request){
 const user=await currentUser(request);if(!user)return Response.json({error:"Entre na sua conta."},{status:401});
 const db=adminSupabase();
 const [professional,account]=await Promise.all([
  db.from("provider_profiles").select("category,is_company").eq("id",user.id).is("deactivated_at",null).maybeSingle(),
  db.from("profiles").select("role").eq("id",user.id).maybeSingle()
 ])
 const profile=professional.data
 // Temporary, read-only preview for one administrator. Never change billing records.
 const start=Date.parse("2026-12-28T15:49:00Z")
 const end=start+3*86400000
 const preview=account.data?.role==="admin"&&Date.now()>=start&&Date.now()<end&&
   createHash("sha256").update(user.id).digest("hex")==="732c023663e09223e50a12eb939a3714a8ab43f7c8f8948ad0c496c3acebb012"
 const display=(sub:any)=>preview&&sub?{...sub,status:"past_due",trial_started_at:new Date(start-30*86400000).toISOString(),trial_ends_at:new Date(start).toISOString(),current_period_end:null,grace_ends_at:new Date(end).toISOString()}:sub
 if(!profile||(!preview&&account.data?.role!=="provider"))return Response.json({subscription:null});
 if(new URL(request.url).searchParams.has("summary")){
   const [sub,proof]=await Promise.all([
     db.from("provider_subscriptions").select("provider_id,status,trial_ends_at,current_period_end,admin_suspended").eq("provider_id",user.id).maybeSingle(),
     db.from("subscription_payments").select("id").eq("provider_id",user.id).eq("status","pending").limit(1)
   ]);
   return Response.json({preview,subscription:display(sub.data),pending:!!proof.data?.length});
 }
 const month=new Date(Date.now()+7200000).toISOString().slice(0,7)+"-01";
 const [views,{data:subscription},{data:prices},{data:settings},{data:payments}]=await Promise.all([
  db.from("provider_monthly_views").select("visits").eq("provider_id",user.id).eq("month_start",month).maybeSingle(),
  db.from("provider_subscriptions").select("*").eq("provider_id",user.id).maybeSingle(),
  db.from("subscription_category_prices").select("category,monthly_price").eq("active",true).order("category"),
  db.from("subscription_settings").select("mpesa_number,mpesa_recipient,emola_number,emola_recipient,bank_name,bank_account_name,bank_nib,payment_instructions").eq("id",true).maybeSingle(),
  db.from("subscription_payments").select("id,amount,payment_method,sender_name,transaction_reference,status,rejection_reason,submitted_at,reviewed_at").eq("provider_id",user.id).order("created_at",{ascending:false}).limit(12)
 ]);

 return Response.json({monthlyViews:views.error?null:views.data?.visits??0,preview,subscription:display(subscription),category:profile.category,price:monthlyPrice(profile,prices??[]),payment_settings:destinations(settings),payments:payments??[]});
}
