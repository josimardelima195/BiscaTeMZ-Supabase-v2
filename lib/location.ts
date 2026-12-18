export type PreciseLocation = { latitude:number; longitude:number; accuracy:number };
export async function getPreciseLocation(options:{maxAccuracyMeters?:number;timeoutMs?:number}={}):Promise<PreciseLocation>{
 const maxAccuracy=options.maxAccuracyMeters??150,timeoutMs=options.timeoutMs??25000;
 if(typeof navigator==="undefined"||!navigator.geolocation)throw new Error("Este dispositivo não disponibiliza GPS. Indique a sua zona manualmente.");
 return new Promise((resolve,reject)=>{
  let watchId:number|undefined,best:PreciseLocation|undefined,finished=false;
  const finish=(error?:Error)=>{
   if(finished)return;finished=true;
   if(watchId!==undefined)navigator.geolocation.clearWatch(watchId);
   window.clearTimeout(timer);
   if(error)reject(error);
   else if(best&&best.accuracy<=maxAccuracy)resolve(best);
   else reject(new Error(best?"O GPS está pouco preciso (±"+Math.round(best.accuracy)+" m). Tente junto a uma janela ou use o telemóvel.":"Não foi possível obter uma posição GPS."));
  };
  const timer=window.setTimeout(()=>finish(),timeoutMs);
  try{
   watchId=navigator.geolocation.watchPosition(position=>{
    const {latitude,longitude,accuracy}=position.coords;
    if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||!Number.isFinite(accuracy)||latitude < -90||latitude>90||longitude < -180||longitude>180)return;
    if(!best||accuracy<best.accuracy)best={latitude,longitude,accuracy};
    if(accuracy<=35)finish();
   },error=>{
    if(error.code===1)finish(new Error("Permita o acesso à localização nas definições do navegador."));
    else if(error.code===2&&!best)finish(new Error("O GPS não conseguiu determinar a posição. Verifique o sinal e tente novamente."));
   },{enableHighAccuracy:true,timeout:timeoutMs,maximumAge:0});
  }catch{finish(new Error("Não foi possível iniciar o GPS neste dispositivo."));}
 });
}
const provinceBounds:Record<string,[number,number,number,number]>={
 "maputo cidade":[-26.25,-25.55,32.20,33.10],
 "maputo provincia":[-27.45,-24.20,31.20,33.95],
 "gaza":[-26.90,-21.00,31.00,34.70],
 "inhambane":[-25.60,-20.00,32.80,36.70],
 "sofala":[-21.80,-17.00,33.00,36.90],
 "manica":[-21.80,-17.00,31.40,34.90],
 "tete":[-17.90,-13.90,30.40,35.60],
 "zambezia":[-19.30,-14.90,35.00,39.10],
 "nampula":[-17.60,-12.40,36.40,40.60],
 "cabo delgado":[-14.60,-9.90,35.00,41.60],
 "niassa":[-16.70,-9.50,33.00,38.60]
};
function normalise(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-MZ").trim();}
export function normaliseProviderLocation(province:string,district:string,latitude:number,longitude:number,accuracy:number){
 let resolvedProvince=province.trim();
 if(/muhala/i.test(district))resolvedProvince="Nampula";
 const bounds=provinceBounds[normalise(resolvedProvince)];
 const inMozambique=latitude>=-27.6&&latitude<=-9.5&&longitude>=30&&longitude<=41.7;
 const inProvince=Boolean(bounds&&latitude>=bounds[0]&&latitude<=bounds[1]&&longitude>=bounds[2]&&longitude<=bounds[3]);
 const accurate=Number.isFinite(accuracy)&&accuracy>0&&accuracy<=150;
 const valid=inMozambique&&inProvince&&accurate;
 return {province:resolvedProvince,latitude:valid?latitude:null,longitude:valid?longitude:null,accuracy:valid?accuracy:null,source:valid?"gps":"needs_confirmation",valid};
}
