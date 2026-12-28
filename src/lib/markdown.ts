import { Marked, Renderer } from "marked";
import hljs from "highlight.js";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function unescapeHtml(str: string): string {
  return str
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

export function highlightCode(text: string, lang?: string): string {
  const language = lang && hljs.getLanguage(lang) ? lang : undefined;
  const highlighted = language
    ? hljs.highlight(text, { language }).value
    : hljs.highlightAuto(text).value;
  return `<pre><code class="hljs ${language ? `language-${language}` : ""}">${highlighted}</code></pre>`;
}

function renderExcalidrawCard(src: string, label: string): string {
  return `
    <figure class="excalidraw-card my-6 border border-[#d6d4cc] bg-[#faf9f5]" data-excalidraw-src="${escapeHtml(src)}" data-excalidraw-alt="${escapeHtml(label)}">
      <div class="flex items-center justify-between border-b border-[#d6d4cc] bg-[#eceae3] px-3 py-1.5 font-mono text-[11px] text-[#6e6d68]">
        <span>Excalidraw: ${escapeHtml(label)}</span>
        <button type="button" class="excalidraw-zoom-btn border border-[#121211] bg-[#faf9f5] px-2 py-0.5 text-[10px] font-medium text-[#121211] hover:bg-[#121211] hover:text-[#faf9f5]">
          Fullscreen [↗]
        </button>
      </div>
      <div class="excalidraw-mount flex min-h-[160px] w-full items-center justify-center p-2 font-mono text-xs text-[#6e6d68]">
        Rendering diagram...
      </div>
    </figure>
  `;
}

const renderer = new Renderer();

renderer.code = ({ text, lang }) => highlightCode(text, lang);

renderer.image = ({ href, text }) => {
  const src = href || "";
  const alt = text || "";
  if (src.split("?")[0].toLowerCase().endsWith(".excalidraw")) {
    return renderExcalidrawCard(src, alt || "Excalidraw diagram");
  }
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy" />`;
};

renderer.link = ({ href, text }) => {
  const url = href || "#";
  const isExternal = url.startsWith("http");
  return `<a href="${escapeHtml(url)}"${isExternal ? ' target="_blank" rel="noopener noreferrer"' : ""}>${text}</a>`;
};

const marked = new Marked({ gfm: true, breaks: true, renderer });

function looksLikeHtml(content: string): boolean {
  return /^<(h[1-6]|p|ul|ol|blockquote|pre|div|figure|img|table|hr)\b/i.test(
    content.trim()
  );
}

export function renderMarkdown(content: string): string {
  const raw = content || "";
  if (!looksLikeHtml(raw)) return marked.parse(raw) as string;

  return raw
    .replace(
      /<pre><code(?:\s+class="language-([^"]+)")?>([\s\S]*?)<\/code><\/pre>/g,
      (_, lang: string | undefined, code: string) =>
        highlightCode(unescapeHtml(code), lang)
    )
    .replace(
      /<img\b[^>]*src="([^"]*\.excalidraw(?:\?[^"]*)?)"[^>]*>/gi,
      (tag, src: string) => {
        const altMatch = tag.match(/alt="([^"]*)"/i);
        return renderExcalidrawCard(src, altMatch?.[1] || "Excalidraw diagram");
      }
    );
}

export function toEditorHtml(content: string): string {
  const raw = content || "";
  return looksLikeHtml(raw) ? raw : (marked.parse(raw) as string);
}
