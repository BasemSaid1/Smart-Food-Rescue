import { Request, Response, Router } from "express";
import { openApiDocument } from "./openapi";

const router = Router();

const SWAGGER_CDN = "https://unpkg.com/swagger-ui-dist@5/swagger-ui-dist";

// صفحة Swagger UI. المكتبة بتتحمّل من CDN، ولو مفيش إنترنت الصفحة بتقول
// إن ملف الوصف موجود على /api-docs.json (نفس الـ spec بدون واجهة)
const swaggerPage = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Smart Food Rescue API</title>
    <link rel="stylesheet" href="${SWAGGER_CDN}/swagger-ui.css" />
    <style>
      body { margin: 0; font-family: system-ui, sans-serif; background: #f8fafc; }
      .topbar { display: none; }
      #fallback { padding: 24px; color: #334155; }
      #fallback a { color: #15803d; }
    </style>
  </head>
  <body>
    <div id="swagger-ui"></div>
    <div id="fallback" hidden>
      <h2>Swagger UI needs internet</h2>
      <p>
        The UI bundle loads from a CDN. Without a connection you can still read the
        same document at <a href="/api-docs.json">/api-docs.json</a>.
      </p>
    </div>
    <script src="${SWAGGER_CDN}/swagger-ui-bundle.js" onerror="document.getElementById('fallback').hidden = false"></script>
    <script>
      if (window.SwaggerUIBundle) {
        window.SwaggerUIBundle({
          url: "/api-docs.json",
          dom_id: "#swagger-ui",
          deepLinking: true,
          withCredentials: true,
          persistAuthorization: true,
          defaultModelsExpandDepth: -1,
        });
      } else {
        document.getElementById("fallback").hidden = false;
      }
    </script>
  </body>
</html>`;

router.get("/api-docs.json", (_req: Request, res: Response) => {
  res.json(openApiDocument);
});

router.get("/api-docs", (_req: Request, res: Response) => {
  res.type("html").send(swaggerPage);
});

export default router;
