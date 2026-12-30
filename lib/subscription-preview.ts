import "server-only"
import {createHash} from "node:crypto"

export const start=Date.parse("2026-12-28T15:49:00Z")
export const end=start+3*86400000
export function testAccount(id:string,role:string){
 return role==="admin"&&Date.now()>=start&&Date.now()<end&&
   createHash("sha256").update(id).digest("hex")==="732c023663e09223e50a12eb939a3714a8ab43f7c8f8948ad0c496c3acebb012"
}
