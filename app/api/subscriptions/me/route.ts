import { adminSupabase,currentUser } from "@/lib/supabase-server";
export async function GET(request:Request){
 const user=await currentUser(request);if(!user)return Response.json({error:"Entre na sua conta."},{status:401});
 const db=adminSupabase();
 const [{data:profile},{data:subscription},{data:prices},{data:settings},{data:payments}]=await Promise.all([
  db.from("profiles").select("role").eq("id",user.id).maybeSingle(),
  db.from("provider_subscriptions").select("*").eq("provider_id",user.id).maybeSingle(),
  db.from("subscription_category_prices").select("category,monthly_price").eq("active",true).order("category"),
  db.from("subscription_settings").select("mpesa_number,mpesa_recipient,emola_number,emola_recipient,bank_name,bank_account_name,bank_nib,payment_instructions").eq("id",true).maybeSingle(),
  db.from("subscription_payments").select("id,amount,payment_method,sender_name,transaction_reference,status,rejection_reason,submitted_at,reviewed_at").eq("provider_id",user.id).order("created_at",{ascending:false}).limit(12)
 ]);
 if(profile?.role!=="provider")return Response.json({error:"Esta área é exclusiva para prestadores."},{status:403});
 return Response.json({subscription,prices:prices??[],payment_settings:settings??null,payments:payments??[]});
}
