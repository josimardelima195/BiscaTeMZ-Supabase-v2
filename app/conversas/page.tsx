import ActivityHub from "@/app/components/activity-hub";
import MobileDock from "@/app/components/mobile-dock";
export default function ConversasPage(){ return <main className="account-page"><header className="account-top"><a className="brand" href="/"><img className="dj-symbol" src="/djobaja.webp" alt=""/>DjobaJá</a><a className="hub-link" href="/conta">Conta</a></header><section className="account-shell standalone-hub"><ActivityHub mode="conversas" /></section><MobileDock active="messages"/></main> }
