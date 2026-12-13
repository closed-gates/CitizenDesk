import { auth } from "@/lib/auth/server";

// Signed-out visitors to protected routes are sent to /login.
// Add new protected route prefixes to the matcher.
export default auth.middleware({ loginUrl: "/login" });

export const config = {
  matcher: [
    "/fees/:path*",
    "/prerequisites/:path*",
    "/dashboard/:path*",
    "/checklist/:path*",
    "/forms/:path*",
    "/form-guides/manage/:path*",
    "/applications/:path*",
    "/directory/:path*",
    "/walkthrough/:path*",
    "/offices/:path*",
    "/appointments/:path*",
    "/scam/:path*",
    "/complaints/:path*",
    "/help/manage/:path*",
    "/notifications/:path*",
    "/documents/:path*",
    "/account/:path*",
  ],
};
