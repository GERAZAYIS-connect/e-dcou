// Point d'entrée unique de l'API : les routes sont déclarées dans lib/server/routes/*.
import "@/lib/server/routes/core"
import "@/lib/server/routes/modules"
import "@/lib/server/routes/vie-cite"
import "@/lib/server/routes/historique"
import "@/lib/server/routes/actualites"
import "@/lib/server/routes/pilotage"
import "@/lib/server/routes/p2"
import "@/lib/server/routes/superadmin"
import { handle } from "@/lib/server/http"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type Context = { params: Promise<{ path: string[] }> }

const handler = async (req: Request, ctx: Context) => handle(req, (await ctx.params).path)

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE }
