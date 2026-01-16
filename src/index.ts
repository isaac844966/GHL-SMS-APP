import app from "./app.js";
import env from "./env.js";

const port = env.PORT;

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
  console.log(`API Documentation available at http://localhost:${port}/docs`);
  console.log(
    `OpenAPI spec available at http://localhost:${port}/docs/openapi.json`
  );
});

console.log(`curl http://localhost:${port}/api/products`);
console.log(`curl http://localhost:${port}/health`);
