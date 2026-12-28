import {monthlyPrice,destinations} from "@/lib/monthly";
import { adminSupabase,currentUser } from "@/lib/supabase-server";
const methods=new Set(["mpesa","emola","nib"]);
export async function POST(request:Request){
 const user=await currentUser(request);if(!user)return Response.json({error:"Entre na sua conta."},{status:401});
 const form=await request.formData(),method=String(form.get("method")??""),sender=String(form.get("sender_name")??"").trim(),reference=String(form.get("transaction_reference")??"").trim(),candidate=form.get("proof");
 if(!methods.has(method)||sender.length<2||sender.length>120||reference.length<3||reference.length>120)return Response.json({error:"Preencha o método, nome do remetente e referência da transação."},{status:400});
 if(!(candidate instanceof File)||candidate.size<100||candidate.size>8*1024*1024||!["image/jpeg","image/png","image/webp","application/pdf"].includes(candidate.type))return Response.json({error:"Envie um comprovativo JPG, PNG, WebP ou PDF até 8 MB."},{status:400});
 const db=adminSupabase();
 const settings=destinations((await db.from("subscription_settings").select("*").eq("id",true).maybeSingle()).data)
 if(!settings[method==="nib"?"bank_nib":method+"_number"])return Response.json({error:"Método indisponível."},{status:400})
 const [{data:profile},{data:subscription},{data:price},{data:pending}] = await Promise.all([
  db.from("provider_profiles").select("category,is_company").eq("id",user.id).maybeSingle(),
  db.from("provider_subscriptions").select("*").eq("provider_id",user.id).maybeSingle(),
  db.from("subscription_category_prices").select("category,monthly_price").eq("active",true),
  db.from("subscription_payments").select("id").eq("provider_id",user.id).eq("status","pending").maybeSingle()
 ]);
 if(!profile||!subscription)return Response.json({error:"Perfil profissional ou assinatura não encontrados."},{status:404});
 if(pending)return Response.json({error:"Já existe um comprovativo pendente de análise."},{status:409});
 if(subscription.admin_suspended||Date.parse(subscription.trial_ends_at)>Date.now())return Response.json({error:"Pagamento ainda indisponível."},{status:409})
 const amount=monthlyPrice(profile,price??[])
 if(!amount)return Response.json({error:"Não existe um preço configurado para a sua categoria. Contacte a administração."},{status:409});
 const path=user.id+"/"+crypto.randomUUID();
 const upload=await db.storage.from("subscription-proofs").upload(path,candidate,{contentType:candidate.type,upsert:false});
 if(upload.error)return Response.json({error:"Não foi possível guardar o comprovativo."},{status:500});
 const inserted=await db.from("subscription_payments").insert({provider_id:user.id,subscription_id:subscription.id,amount,payment_method:method,sender_name:sender,transaction_reference:reference,proof_storage_path:path,proof_file_name:candidate.name.slice(0,180)}).select("id").single();
 if(inserted.error){await db.storage.from("subscription-proofs").remove([path]);return Response.json({error:inserted.error.code==="23505"?"Já existe um comprovativo pendente.":"Não foi possível registar o pagamento."},{status:500});}
 await db.from("notifications").insert({user_id:user.id,title:"Comprovativo recebido",body:"Recebemos o seu comprovativo de assinatura. A equipa irá analisá-lo.",href:"/conta#assinatura"});
 const {data:admins}=await db.from("profiles").select("id").eq("role","admin");
 if(admins?.length)await db.from("notifications").insert(admins.map(a=>({user_id:a.id,title:"Novo pagamento de assinatura",body:"Um prestador enviou um comprovativo para validação.",href:"/admin/assinaturas"})));
 return Response.json({ok:true,payment_id:inserted.data.id},{status:201});
}
