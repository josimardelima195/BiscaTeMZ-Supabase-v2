// The three sheets have 12 photographs each, read left to right, then top to bottom.
const pictures = {
 psychology:0, doctor:1, nursing:2, accounting:3, law:4, consulting:5,
 design:6, programming:7, marketing:8, braids:9, beauty:10, sewing:11,
 carpentry:12, welding:13, cooling:14, driving:15, delivery:16, moving:17,
 gardening:18, security:19, pest:20, cooking:21, decoration:22, sound:23,
 cakes:24, hair:25, barber:26, nails:27, makeup:28, catering:29,
 cleaning:30, plumbing:31, electrical:32, maintenance:33, tutor:34, planning:35,
 mason:"mason", painter:"painter", mechanic:"mechanic", photography:"photographer",
 teacher:"teacher", construction:"construction",
} as const

// Match whole words, including accents and common variants in custom professions.
const aliases: [keyof typeof pictures,RegExp][]=[
 ["braids",/trancistas?|trancas?|trancadeiras?|box braids?/],
 ["cakes",/boleir[ao]s?|bolier[ao]s?|bolos?|confeit\w*|pastel\w*/],
 ["barber",/barbeir\w*|barbearia/],["nails",/manicur\w*|pedicur\w*|unhas?/],
 ["makeup",/maquilh\w*|maquiag\w*|maquiador\w*|makeup/],["hair",/cabeleir\w*/],
 ["beauty",/estetic\w*|beleza/],["sewing",/costur\w*|alfaiat\w*/],
 ["psychology",/psicolog\w*|psicoterap\w*/],["nursing",/enferm\w*/],["doctor",/medic[ao]s?|clinica/],
 ["accounting",/contabil\w*|contador(?:es)?/],["law",/advog\w*|juridic\w*/],
 ["marketing",/marketing|publicidade/],["design",/design\w*|grafica/],
 ["programming",/programa\w*|informatica|tecnologia|software/],["consulting",/consultor\w*/],
 ["carpentry",/carpint\w*|marcen\w*/],["welding",/serralh\w*|solda\w*/],
 ["cooling",/tecnic[oa] de frio|climatiza\w*|ar condicionado|refrigeracao/],
 ["driving",/motoristas?|taxi\w*|chapa/],["delivery",/entreg\w*|estafetas?/],
 ["moving",/transport\w*|mudancas?/],["gardening",/jardin\w*|paisag\w*/],
 ["security",/seguranca|vigilantes?/],["pest",/desinfest\w*|pragas?/],
 ["catering",/catering|buffet/],["cooking",/cozinh\w*|restaurante|chef/],
 ["sound",/som e iluminacao|dj|sonorizacao/],["photography",/fotograf\w*|video/],
 ["planning",/organizacao de eventos|organizadora? de eventos/],["decoration",/decor\w*|eventos?|festas?|tendas?/],
 ["electrical",/elec?tric\w*/],["plumbing",/canaliz\w*|hidraul\w*/],["mason",/pedreir\w*/],
 ["painter",/pintor\w*|pintura/],["mechanic",/mecanic\w*/],["cleaning",/limpeza\w*|domestic[ao]/],
 ["tutor",/explicad\w*|explicacoes|tutora?/],["teacher",/professor\w*|ensino|aulas?/],
 ["construction",/construcao|obras/],["maintenance",/manutencao|reparac\w*/]
]
const patterns=aliases.map(([name,pattern])=>({name,pattern:new RegExp("\\b(?:"+pattern.source+")\\b")}))
function profession(category:string){
 const key=category.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[-\s]+/g," ").trim()
 if(key==="catering e pastelaria")return "catering"
 if(/\b(sobrancelhas?|cilios|seguranca informatica|ciberseguranca|seguranca no trabalho|pintura artistica)\b/.test(key))return undefined
 return patterns.find(entry=>entry.pattern.test(key))?.name
}
export function servicePicture(category:string){
 const key=profession(category)
 return key ? pictures[key] : null
}
export function professionKeywords(category:string){
 switch(profession(category)){
  case "cakes":return "boleiras boleiros bolieras bolos pasteleira pastelaria confeitaria confeiteiras confeiteiros"
  case "braids":return "trancistas tranças trançadeiras"
  case "catering":return "catering bolos"
  default:return ""
 }
}
