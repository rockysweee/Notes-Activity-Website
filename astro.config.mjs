import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import fs from "fs";
import path from "path";
import {
  createDsaTopic,
  createSystemDesignTopic,
  saveDsaCodeFiles,
  saveDsaProblems,
  saveDsaTopicMarkdown,
  saveSystemDesignTopicMarkdown,
} from "./src/lib/content.ts";
import { renderMarkdown } from "./src/lib/markdown.ts";

/**
 * Local-only dev middleware so you can edit notes, problems, code files,
 * and upload images/Excalidraw files during `astro dev`, while `astro build`
 * outputs 100% pure static HTML for Vercel.
 */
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

        try {
          // Read raw body buffer
          const chunks = [];
          for await (const chunk of req) {
            chunks.push(chunk);
          }
          const rawBody = Buffer.concat(chunks);

          if (url === "/api/upload" && req.method === "POST") {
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
            const buffer = Buffer.from(await file.arrayBuffer());
            const uploadsDir = path.join(process.cwd(), "public", "uploads");
            if (!fs.existsSync(uploadsDir)) {
              fs.mkdirSync(uploadsDir, { recursive: true });
            }
            const safeName = file.name
              .toLowerCase()
              .replace(/[^a-z0-9._-]+/g, "-")
              .replace(/^-+|-+$/g, "");
            const fileName = `${Date.now()}-${safeName || "note.png"}`;
            fs.writeFileSync(path.join(uploadsDir, fileName), buffer);
            return sendJson(200, { url: `/uploads/${fileName}` });
          }

          const body = rawBody.length ? JSON.parse(rawBody.toString("utf-8")) : {};

          if (url === "/api/preview-markdown" && req.method === "POST") {
            return sendJson(200, { html: renderMarkdown(body.content || "") });
          }

          if (url === "/api/topics" && req.method === "POST") {
            const title = (body.title || "").trim();
            const summary = (body.summary || "").trim();
            if (!title) return sendJson(400, { error: "Title is required" });

            if (body.kind === "dsa") {
              const created = createDsaTopic(title, summary);
              return sendJson(200, {
                topic: created,
                href: `/dsa/${created.slug}/notes`,
              });
            }
            if (body.kind === "system-design") {
              const created = createSystemDesignTopic(title, summary);
              return sendJson(200, {
                topic: created,
                href: `/system-design/${created.slug}`,
              });
            }
            return sendJson(400, { error: "Invalid kind" });
          }

          const dsaProblemsMatch = url.match(/^\/api\/dsa\/([^/]+)\/problems$/);
          if (dsaProblemsMatch && req.method === "PUT") {
            const updated = saveDsaProblems(
              dsaProblemsMatch[1],
              Array.isArray(body.problems) ? body.problems : [],
              Array.isArray(body.newlySolvedTitles) ? body.newlySolvedTitles : []
            );
            return updated
              ? sendJson(200, updated)
              : sendJson(404, { error: "Topic not found" });
          }

          const dsaCodeMatch = url.match(/^\/api\/dsa\/([^/]+)\/code$/);
          if (dsaCodeMatch && req.method === "PUT") {
            const updated = saveDsaCodeFiles(
              dsaCodeMatch[1],
              Array.isArray(body.codeFiles) ? body.codeFiles : [],
              typeof body.changedFilename === "string"
                ? body.changedFilename
                : undefined
            );
            return updated
              ? sendJson(200, updated)
              : sendJson(404, { error: "Topic not found" });
          }

          const dsaNotesMatch = url.match(/^\/api\/dsa\/([^/]+)$/);
          if (dsaNotesMatch && req.method === "PUT") {
            const updated = saveDsaTopicMarkdown(
              dsaNotesMatch[1],
              { status: body.status, summary: body.summary },
              body.content ?? ""
            );
            return updated
              ? sendJson(200, updated)
              : sendJson(404, { error: "Topic not found" });
          }

          const sdMatch = url.match(/^\/api\/system-design\/([^/]+)$/);
          if (sdMatch && req.method === "PUT") {
            const updated = saveSystemDesignTopicMarkdown(
              sdMatch[1],
              {
                status: body.status,
                summary: body.summary,
                githubUrl: body.githubUrl,
              },
              body.content ?? ""
            );
            return updated
              ? sendJson(200, updated)
              : sendJson(404, { error: "Topic not found" });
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
