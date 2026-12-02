import { listCases } from "@/lib/cases";
import { parsePageNumber } from "@/lib/page-number";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!Array.isArray(body.keys) || body.keys.length > 5000 || body.keys.some((key: unknown) => typeof key !== "string" || !/^[a-f0-9]{64}$/.test(key))) {
      return Response.json({error:"Selección inválida o demasiado extensa."}, {status:400});
    }
    const detector = typeof body.detector === "string" ? body.detector : "";
    const page = parsePageNumber(String(body.page ?? "1"));
    const result = await listCases(page, detector, {keys:body.keys, exclude:body.exclude === true}, body.scope === "context" || body.scope === "verify" ? body.scope : "review");
    if (!result) return Response.json({error:"La cola no está disponible."}, {status:503});
    return Response.json(result, {headers:{"Cache-Control":"no-store"}});
  } catch {
    return Response.json({error:"No se ha podido filtrar la cola."}, {status:500});
  }
}
