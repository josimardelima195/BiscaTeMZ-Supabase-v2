import {testAccount} from "@/lib/subscription-preview";
import {monthlyPrice,destinations} from "@/lib/monthly";
import { adminSupabase,currentUser } from "@/lib/supabase-server";
const methods=new Set(["mpesa","emola","nib"]);
export async function POST(request:Request){
 const user=await currentUser(request);if(!user)return Response.json({error:"Entre na sua conta."},{status:401});
 const form=await request.formData().catch(()=>null);if(!form)return Response.json({error:"Formato inválido."},{status:400});
 const method=String(form.get("method")??""),reference=String(form.get("transaction_reference")??"").trim(),candidate=form.get("proof");
 if(!methods.has(method)||reference.length<3||reference.length>1000)return Response.json({error:"Escolha o método e indique o ID ou cole a mensagem de pagamento."},{status:400});
 if(!(candidate instanceof File)||candidate.size<100||candidate.size>4*1024*1024||!["image/jpeg","image/png","image/webp","application/pdf"].includes(candidate.type))return Response.json({error:"Envie um comprovativo JPG, PNG, WebP ou PDF até 4 MB."},{status:400});
 const db=adminSupabase();
 const {data:account}=await db.from("profiles").select("role,full_name").eq("id",user.id).maybeSingle()
 const preview=testAccount(user.id,account?.role)
 if(!preview&&account?.role!=="provider")return Response.json({error:"Conta sem assinatura disponível."},{status:403})
 if((form.get("test")==="true")!==preview)return Response.json({error:"A sessão mudou. Recarregue a página."},{status:409})
 const ledger=preview?"subscription_test_payments":"subscription_payments"
 const sender=String(account?.full_name||"").trim().slice(0,120)
 const settings=destinations((await db.from("subscription_settings").select("*").eq("id",true).maybeSingle()).data)
 if(!settings[method==="nib"?"bank_nib":method+"_number"])return Response.json({error:"Método indisponível."},{status:400})
 const [{data:profile},{data:subscription},{data:price},{data:pending}] = await Promise.all([
  db.from("provider_profiles").select("category,is_company").is("deactivated_at",null).eq("id",user.id).maybeSingle(),
  db.from("provider_subscriptions").select("*").eq("provider_id",user.id).maybeSingle(),
  db.from("subscription_category_prices").select("category,monthly_price").eq("active",true),
  db.from(ledger).select("id").eq("provider_id",user.id).eq("status","pending").maybeSingle()
 ]);
 if(!profile||!subscription)return Response.json({error:"Perfil profissional ou assinatura não encontrados."},{status:404});
 if(pending)return Response.json({error:"Já existe um comprovativo pendente de análise."},{status:409});
 if(subscription.admin_suspended||(!preview&&Date.parse(subscription.trial_ends_at)>Date.now()))return Response.json({error:"Pagamento ainda indisponível."},{status:409})
 const amount=monthlyPrice(profile,price??[])
 if(!amount)return Response.json({error:"Não existe um preço configurado para a sua categoria. Contacte a administração."},{status:409});
 const path=user.id+"/"+(preview?"test/":"")+crypto.randomUUID();
 const upload=await db.storage.from("subscription-proofs").upload(path,candidate,{contentType:candidate.type,upsert:false});
 if(upload.error)return Response.json({error:"Não foi possível guardar o comprovativo."},{status:500});
 const inserted=await db.from(ledger).insert({provider_id:user.id,subscription_id:subscription.id,amount,payment_method:method,sender_name:sender.length>=2?sender:"Prestador",transaction_reference:reference,proof_storage_path:path,proof_file_name:candidate.name.slice(0,180)}).select("id").single();
 if(inserted.error){await db.storage.from("subscription-proofs").remove([path]);return Response.json({error:inserted.error.code==="23505"?"Já existe um comprovativo pendente.":"Não foi possível registar o pagamento."},{status:500});}
 if(preview)return Response.json({ok:true,test:true,payment_id:inserted.data.id},{status:201});
 await db.from("notifications").insert({user_id:user.id,title:"Comprovativo recebido",body:"Recebemos o seu comprovativo de assinatura. A equipa irá analisá-lo.",href:"/conta#assinatura"});
 const {data:admins}=await db.from("profiles").select("id").eq("role","admin");
 if(admins?.length)await db.from("notifications").insert(admins.map(a=>({user_id:a.id,title:"Novo pagamento de assinatura",body:"Um prestador enviou um comprovativo para validação.",href:"/admin/assinaturas"})));
 return Response.json({ok:true,payment_id:inserted.data.id},{status:201});
}
