import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
  extendZodWithOpenApi,
  type RouteConfig, 
} from "@asteasolutions/zod-to-openapi";
import type { InfoObject, OpenAPIObject } from "openapi3-ts/oas30";
import { z } from "zod";

extendZodWithOpenApi(z);

export class OpenAPIConfig {
  private registry: OpenAPIRegistry;

  constructor() {
    this.registry = new OpenAPIRegistry();
  }

  registerPath(pathConfig: RouteConfig) {
    this.registry.registerPath(pathConfig);
  }

  registerComponent(name: string, schema: z.ZodType<any>) {
    this.registry.register(name, schema);
  }

  generateDocument(info: InfoObject): OpenAPIObject {
    const generator = new OpenApiGeneratorV3(this.registry.definitions);

    return generator.generateDocument({
      openapi: "3.0.0",
      info,
      servers: [
        {
          url: process.env.FRONTEND_URL!,
          description: "Development server",
        },
      ],
    });
  }
}
