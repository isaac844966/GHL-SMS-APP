import { OpenAPIConfig } from "./openapi-config.js";
import type { OpenAPIRoute } from "./types.js";

const openAPIRoutes: OpenAPIRoute[] = [];

export function registerOpenAPIRoutes(routes: OpenAPIRoute[]) {
  openAPIRoutes.push(...routes);
}

export function generateOpenAPIDocument() {
  const openapi = new OpenAPIConfig();

  openAPIRoutes.forEach((route) => {
    openapi.registerPath(route);
  });

  return openapi.generateDocument({
    title: "GoHighLevel Platform API",
    version: "1.0.0",
    description:
      "API for managing GoHighLevel subaccounts, payments, and affiliates",
  });
}
