import { guard } from "@/lib/db";
import { findTerritories, getTerritories } from "@/lib/territories";

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim().slice(0, 100);
  if (!q || q.length < 2) return Response.json([]);
  const catalogue = await guard(getTerritories);
  if (!catalogue || catalogue === "missing") return Response.json([]);
  return Response.json(findTerritories(catalogue, q).slice(0, 6).map(place => ({
    key: place.key, name: place.name,
    context: [place.level, place.parent?.name].filter(Boolean).join(" · "),
  })));
}
