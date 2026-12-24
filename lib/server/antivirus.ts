import { createConnection } from "node:net"

export async function analyserFichier(data: Buffer): Promise<"sain" | "detecte" | "indisponible" | "non_configure"> {
  const hote = process.env.DCOU_CLAMD_HOST?.trim()
  if (!hote) return "non_configure"
  const port = Number(process.env.DCOU_CLAMD_PORT ?? 3310)
  if (!Number.isInteger(port) || port < 1 || port > 65535) return "indisponible"

  return new Promise((resolve) => {
    const socket = createConnection({ host: hote, port })
    let reponse = ""
    const terminer = (resultat: "sain" | "detecte" | "indisponible") => {
      clearTimeout(timer)
      socket.destroy()
      resolve(resultat)
    }
    const timer = setTimeout(() => terminer("indisponible"), 10_000)
    socket.once("error", () => terminer("indisponible"))
    socket.once("close", () => terminer("indisponible"))
    socket.on("data", (partie) => {
      reponse += partie.toString("utf8")
      if (reponse.length > 1024) return terminer("indisponible")
      const fin = reponse.indexOf("\0")
      if (fin < 0) return
      const ligne = reponse.slice(0, fin)
      terminer(ligne === "stream: OK" ? "sain" : /^stream: .+ FOUND$/.test(ligne) ? "detecte" : "indisponible")
    })
    socket.once("connect", () => {
      const taille = Buffer.alloc(4)
      taille.writeUInt32BE(data.length)
      socket.write("zINSTREAM\0")
      socket.write(taille)
      socket.write(data)
      socket.write(Buffer.alloc(4))
    })
  })
}
