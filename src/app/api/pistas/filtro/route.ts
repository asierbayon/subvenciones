import { listDiscovery } from '@/lib/discovery';
import { parsePageNumber } from '@/lib/page-number';

export async function POST(request:Request){
  try {
    const body=await request.json();
    if(!Array.isArray(body.keys)||body.keys.length>5000||body.keys.some((key:unknown)=>typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key)))return Response.json({error:'Selección inválida.'},{status:400});
    const input=body.filters && typeof body.filters==='object'?body.filters:{};
    const filters={kind:typeof input.kind==='string'?input.kind:'',q:typeof input.q==='string'?input.q:'',sort:typeof input.sort==='string'?input.sort:''};
    const page=parsePageNumber(String(body.page ?? '1'));
    const result=await listDiscovery(page,filters,{keys:body.keys,exclude:body.exclude===true});
    if(!result)return Response.json({error:'Las pistas no están disponibles.'},{status:503});
    return Response.json(result,{headers:{'Cache-Control':'no-store'}});
  }catch{return Response.json({error:'No se pudo filtrar.'},{status:500});}
}
