interface ExcalidrawElement {
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  strokeColor?: string;
  backgroundColor?: string;
  strokeWidth?: number;
  points?: [number, number][];
  text?: string;
  fontSize?: number;
  endArrowhead?: string | null;
  isDeleted?: boolean;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function excalidrawJsonToSvg(data: {
  elements?: ExcalidrawElement[];
  appState?: { viewBackgroundColor?: string };
}): string {
  const elements = (data.elements ?? []).filter((el) => !el.isDeleted);
  if (elements.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 160" style="width:100%;height:auto;background:#faf9f5"><text x="300" y="84" text-anchor="middle" font-size="13" fill="#6e6d68" font-family="monospace">EMPTY CANVAS</text></svg>`;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    if (el.points?.length) {
      for (const [px, py] of el.points) {
        minX = Math.min(minX, el.x + px);
        minY = Math.min(minY, el.y + py);
        maxX = Math.max(maxX, el.x + px);
        maxY = Math.max(maxY, el.y + py);
      }
    } else {
      minX = Math.min(minX, el.x, el.x + el.width);
      minY = Math.min(minY, el.y, el.y + el.height);
      maxX = Math.max(maxX, el.x, el.x + el.width);
      maxY = Math.max(maxY, el.y, el.y + el.height);
    }
  }

  const pad = 24;
  const vbW = Math.max(160, Math.ceil(maxX - minX + pad * 2));
  const vbH = Math.max(100, Math.ceil(maxY - minY + pad * 2));
  const bg = data.appState?.viewBackgroundColor || "#faf9f5";

  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${Math.floor(minX - pad)} ${Math.floor(minY - pad)} ${vbW} ${vbH}" style="width:100%;height:auto;display:block;background:${escapeXml(bg)}">`,
    `<defs><marker id="exc-arrow" markerWidth="10" markerHeight="7" refX="8" refY="3.5" orient="auto"><polygon points="0 0, 10 3.5, 0 7" fill="#121211"/></marker></defs>`,
  ];

  for (const el of elements) {
    const stroke = escapeXml(el.strokeColor || "#121211");
    const fill = escapeXml(
      el.backgroundColor && el.backgroundColor !== "transparent"
        ? el.backgroundColor
        : "none"
    );
    const sw = el.strokeWidth ?? 2;

    if (el.type === "rectangle") {
      parts.push(`<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
    } else if (el.type === "ellipse") {
      parts.push(`<ellipse cx="${el.x + el.width / 2}" cy="${el.y + el.height / 2}" rx="${Math.abs(el.width / 2)}" ry="${Math.abs(el.height / 2)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
    } else if (el.type === "diamond") {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      parts.push(`<polygon points="${cx},${el.y} ${el.x + el.width},${cy} ${cx},${el.y + el.height} ${el.x},${cy}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
    } else if ((el.type === "line" || el.type === "arrow" || el.type === "freedraw") && el.points?.length) {
      const d = el.points.map(([px, py], i) => `${i === 0 ? "M" : "L"}${el.x + px} ${el.y + py}`).join(" ");
      const marker = el.type === "arrow" && el.endArrowhead !== null ? ' marker-end="url(#exc-arrow)"' : "";
      parts.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${marker}/>`);
    } else if (el.type === "text" && el.text) {
      const fs = el.fontSize ?? 16;
      el.text.split("\n").forEach((line, idx) => {
        parts.push(`<text x="${el.x}" y="${el.y + fs + idx * fs * 1.25}" font-size="${fs}" fill="${stroke}" font-family="-apple-system, BlinkMacSystemFont, sans-serif">${escapeXml(line)}</text>`);
      });
    }
  }

  parts.push("</svg>");
  return parts.join("");
}

function showLightbox(node: Node, captionText: string) {
  const modal = document.getElementById("media-lightbox");
  const content = document.getElementById("media-lightbox-content");
  const caption = document.getElementById("media-lightbox-caption");
  if (!modal || !content || !caption) return;
  content.replaceChildren(node);
  caption.textContent = captionText;
  modal.classList.remove("hidden");
  modal.classList.add("flex");
}

function openImageLightbox(src: string, alt: string) {
  const img = document.createElement("img");
  img.src = src;
  img.alt = alt;
  img.className = "block max-h-[85vh] max-w-[92vw] w-auto object-contain";
  showLightbox(img, alt);
}

export async function hydrateMediaAndExcalidraw(root: ParentNode = document) {
  const cards = Array.from(root.querySelectorAll<HTMLElement>(".excalidraw-card"));
  if (cards.length > 0) {
    await Promise.all(
      cards.map(async (card) => {
        const src = card.dataset.excalidrawSrc;
        const alt = card.dataset.excalidrawAlt || "Excalidraw diagram";
        const mount = card.querySelector<HTMLElement>(".excalidraw-mount");
        if (!src || !mount) return;
        try {
          const res = await fetch(src);
          if (!res.ok) throw new Error();
          const svg = excalidrawJsonToSvg(await res.json());
          mount.innerHTML = svg;
          card.querySelector(".excalidraw-zoom-btn")?.addEventListener("click", () => {
            const wrap = document.createElement("div");
            wrap.style.cssText = "min-width:min(88vw,1100px);max-height:82vh;overflow:auto";
            wrap.innerHTML = svg;
            showLightbox(wrap, alt);
          });
        } catch {
          mount.textContent = `Could not load ${src}`;
        }
      })
    );
  }

  root.querySelectorAll<HTMLElement>(".zoomable-img-btn, .prose-archival img").forEach((el) => {
    if (el.closest("#notes-editor")) return;
    if (el instanceof HTMLImageElement) {
      el.style.cursor = "zoom-in";
      el.addEventListener("click", () => openImageLightbox(el.src, el.alt || ""));
    } else {
      el.addEventListener("click", () => {
        const src = el.dataset.imgSrc || "";
        if (src) openImageLightbox(src, el.dataset.imgAlt || "");
      });
    }
  });
}
