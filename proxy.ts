import { NextResponse, type NextRequest } from "next/server"

// Première barrière : sans cookie de session, les espaces privés renvoient à la connexion.
// La validité de la session et le rôle sont vérifiés par chaque route de l'API.
export function proxy(request: NextRequest) {
  if (request.cookies.has("dcou_session")) return NextResponse.next()
  const url = request.nextUrl.clone()
  url.pathname = "/connexion"
  url.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`
  return NextResponse.redirect(url)
}

export const config = {
  matcher: ["/dcou/:path*", "/etudiant/:path*"],
}
