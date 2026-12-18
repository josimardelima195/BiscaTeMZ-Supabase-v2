import ActivityHub from "@/app/components/activity-hub";
import MobileDock from "@/app/components/mobile-dock";
export default function PedidosPage(){ return <main className="account-page"><header className="account-top"><a className="brand" href="/"><b>J</b>Djoba Já</a><a className="hub-link" href="/conta">Conta</a></header><section className="account-shell standalone-hub"><ActivityHub mode="pedidos" /></section><MobileDock active="requests"/></main> }
