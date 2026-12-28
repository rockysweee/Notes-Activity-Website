import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import fs from "fs";
import path from "path";
import {
  createDsaTopic,
  createSystemDesignTopic,
  reorderSystemDesignTopics,
  saveDsaCodeFiles,
  saveDsaHandwrittenNotes,
  saveDsaProblems,
  saveDsaTopicMarkdown,
  saveSystemDesignTopicMarkdown,
} from "./src/lib/content.ts";

function localEditorApiPlugin() {
  return {
    name: "local-editor-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split("?")[0] || "";
        if (!url.startsWith("/api/")) return next();

        const sendJson = (status, data) => {
          res.statusCode = status;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(data));
        };

        const readRawBody = async () => {
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          return Buffer.concat(chunks);
        };

        try {
          if (url === "/api/upload" && req.method === "POST") {
            const rawBody = await readRawBody();
            const webReq = new Request("http://localhost/api/upload", {
              method: "POST",
              headers: req.headers,
              body: rawBody,
            });
            const formData = await webReq.formData();
            const file = formData.get("file");
            if (!file || typeof file === "string") {
              return sendJson(400, { error: "No file provided" });
            }
            const uploadsDir = path.join(process.cwd(), "public", "uploads");
            fs.mkdirSync(uploadsDir, { recursive: true });
            const safeName = file.name
              .toLowerCase()
              .replace(/[^a-z0-9._-]+/g, "-")
              .replace(/^-+|-+$/g, "");
            const fileName = `${Date.now()}-${safeName || "note.png"}`;
            fs.writeFileSync(
              path.join(uploadsDir, fileName),
              Buffer.from(await file.arrayBuffer())
            );
            return sendJson(200, { url: `/uploads/${fileName}` });
          }

          if (req.method !== "POST" && req.method !== "PUT") {
            return sendJson(405, { error: "Method not allowed" });
          }

          const rawBody = await readRawBody();
          const body = rawBody.length ? JSON.parse(rawBody.toString("utf-8")) : {};

          if (url === "/api/fetch-image" && req.method === "POST") {
            const imageUrl = typeof body.url === "string" ? body.url : "";
            if (!/^https?:\/\//i.test(imageUrl)) {
              return sendJson(400, { error: "Invalid image URL" });
            }
            try {
              const imgRes = await fetch(imageUrl);
              if (!imgRes.ok) return sendJson(400, { error: "Fetch failed" });
              const contentType = imgRes.headers.get("content-type") || "";
              if (!contentType.startsWith("image/")) {
                return sendJson(400, { error: "Not an image" });
              }
              const extMap = {
                "image/png": "png",
                "image/jpeg": "jpg",
                "image/jpg": "jpg",
                "image/webp": "webp",
                "image/gif": "gif",
                "image/svg+xml": "svg",
              };
              const mime = contentType.split(";")[0].trim().toLowerCase();
              const ext = extMap[mime] || "png";
              const uploadsDir = path.join(process.cwd(), "public", "uploads");
              fs.mkdirSync(uploadsDir, { recursive: true });
              const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
              fs.writeFileSync(
                path.join(uploadsDir, fileName),
                Buffer.from(await imgRes.arrayBuffer())
              );
              return sendJson(200, { url: `/uploads/${fileName}` });
            } catch {
              return sendJson(400, { error: "Could not download image" });
            }
          }

          if (url === "/api/topics" && req.method === "POST") {
            const title = (body.title || "").trim();
            const summary = (body.summary || "").trim();
            if (!title) return sendJson(400, { error: "Title is required" });

            if (body.kind === "dsa") {
              const created = createDsaTopic(title, summary);
              return sendJson(200, { href: `/dsa/${created.slug}/notes` });
            }
            if (body.kind === "system-design") {
              const created = createSystemDesignTopic(title, summary);
              return sendJson(200, { href: `/system-design/${created.slug}` });
            }
            return sendJson(400, { error: "Invalid kind" });
          }

          if (req.method === "PUT") {
            const respond = (ok) =>
              ok ? sendJson(200, { ok: true }) : sendJson(404, { error: "Not found" });

            let m;
            if ((m = url.match(/^\/api\/dsa\/([^/]+)\/handwritten$/))) {
              return respond(
                saveDsaHandwrittenNotes(
                  m[1],
                  Array.isArray(body.notes) ? body.notes : [],
                  Array.isArray(body.addedItems) ? body.addedItems : []
                )
              );
            }
            if ((m = url.match(/^\/api\/dsa\/([^/]+)\/problems$/))) {
              return respond(
                saveDsaProblems(
                  m[1],
                  Array.isArray(body.problems) ? body.problems : [],
                  Array.isArray(body.newlySolvedTitles) ? body.newlySolvedTitles : []
                )
              );
            }
            if ((m = url.match(/^\/api\/dsa\/([^/]+)\/code$/))) {
              return respond(
                saveDsaCodeFiles(
                  m[1],
                  Array.isArray(body.codeFiles) ? body.codeFiles : [],
                  typeof body.changedFilename === "string" ? body.changedFilename : undefined
                )
              );
            }
            if ((m = url.match(/^\/api\/dsa\/([^/]+)$/))) {
              return respond(
                saveDsaTopicMarkdown(
                  m[1],
                  { status: body.status, summary: body.summary },
                  body.content ?? ""
                )
              );
            }
            if (url === "/api/system-design/reorder") {
              return respond(reorderSystemDesignTopics(body.slugs));
            }
            if ((m = url.match(/^\/api\/system-design\/([^/]+)$/))) {
              return respond(
                saveSystemDesignTopicMarkdown(
                  m[1],
                  {
                    status: body.status,
                    summary: body.summary,
                    githubUrl: body.githubUrl,
                  },
                  body.content ?? ""
                )
              );
            }
          }

          return sendJson(404, { error: "Not found" });
        } catch (err) {
          console.error("[local-editor-api]", err);
          return sendJson(500, { error: "Internal server error" });
        }
      });
    },
  };
}

export default defineConfig({
  output: "static",
  vite: {
    plugins: [tailwindcss(), localEditorApiPlugin()],
  },
});
