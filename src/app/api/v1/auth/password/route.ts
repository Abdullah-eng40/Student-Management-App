import { handleAuthEmailForm } from "@/lib/server/auth-email";

export const POST = (request: Request) => handleAuthEmailForm(request, "password");
