"use client";
import {useParams} from "next/navigation";
export default function LegacyServicePayment(){
 const {requestId}=useParams<{requestId:string}>();
 return <main className="account-page"><section className="account-shell"><p className="eyebrow">DJOBA MZ · PAGAMENTOS</p><h1>Os pagamentos individuais foram descontinuados.</h1><p>O Djoba MZ é gratuito para os clientes. Os serviços são combinados e pagos directamente entre o cliente e o profissional.</p><p>As assinaturas mensais aplicam-se apenas aos prestadores profissionais.</p><a className="primary" href="/">Voltar ao início</a></section></main>;
}
