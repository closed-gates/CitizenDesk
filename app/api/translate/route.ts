import { translateRequest } from "@/controllers/site-translation";

export function POST(request: Request) {
  return translateRequest(request);
}
