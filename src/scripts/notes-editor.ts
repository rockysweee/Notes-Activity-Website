import "../styles/editor.css";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import Image from "@tiptap/extension-image";

const DocImage = Image.extend({
  draggable: true,
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (el) =>
          (el as HTMLElement).style?.width || el.getAttribute("width") || null,
        renderHTML: (attrs) => {
          if (!attrs.width) return {};
          const val =
            typeof attrs.width === "number" ? `${attrs.width}px` : attrs.width;
          return { style: `width: ${val}; height: auto;` };
        },
      },
      align: {
        default: "left",
        parseHTML: (el) => el.getAttribute("data-align") || "left",
        renderHTML: (attrs) => ({ "data-align": attrs.align || "left" }),
      },
    };
  },
});

const editorRoot = document.getElementById("notes-editor");
const rendered = document.getElementById("notes-rendered");
const editTrigger = document.getElementById("edit-notes-btn");
const mountEl = document.getElementById("doc-editor-mount");
const toolbar = document.getElementById("doc-toolbar");
const imgBar = document.getElementById("img-format-bar");
const fileInput = document.getElementById("ed-file-input") as HTMLInputElement | null;
const uploadBtn = document.getElementById("ed-upload-btn");
const cancelBtn = document.getElementById("ed-cancel-btn");
const saveBtn = document.getElementById("ed-save-btn") as HTMLButtonElement | null;

let editor: Editor | null = null;

async function uploadFile(file: File): Promise<string | null> {
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  if (!res.ok) return null;
  const data = await res.json();
  return data.url || null;
}

async function uploadAndInsert(file: File) {
  if (!editor) return;
  if (uploadBtn) uploadBtn.textContent = "Uploading...";
  try {
    const url = await uploadFile(file);
    if (!url) return alert("Upload failed");
    const label = file.name.replace(/\.[^.]+$/, "") || "Image";
    editor.chain().focus().setImage({ src: url, alt: label }).run();
  } finally {
    if (uploadBtn) uploadBtn.textContent = "+ Image / Diagram";
  }
}

async function resolveHtmlImagesAndInsert(html: string) {
  if (!editor) return;
  if (uploadBtn) uploadBtn.textContent = "Importing images...";
  try {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const imgs = Array.from(doc.querySelectorAll("img"));

    await Promise.all(
      imgs.map(async (img) => {
        const src = img.getAttribute("src") || "";
        if (!src || src.startsWith("/uploads/")) return;

        if (src.startsWith("data:image/")) {
          try {
            const blob = await (await fetch(src)).blob();
            const ext = blob.type.split("/")[1]?.split("+")[0] || "png";
            const file = new File([blob], `pasted.${ext}`, { type: blob.type });
            const localUrl = await uploadFile(file);
            if (localUrl) img.setAttribute("src", localUrl);
          } catch {
            // keep original data URI as fallback (allowBase64 is enabled)
          }
        } else if (/^https?:\/\//i.test(src)) {
          try {
            const res = await fetch("/api/fetch-image", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ url: src }),
            });
            if (res.ok) {
              const data = await res.json();
              if (data.url) img.setAttribute("src", data.url);
            }
          } catch {
            // fallback to original external src
          }
        }
      })
    );

    editor.chain().focus().insertContent(doc.body.innerHTML).run();
  } finally {
    if (uploadBtn) uploadBtn.textContent = "+ Image / Diagram";
  }
}

function updateToolbarState() {
  if (!editor || !toolbar) return;

  if (imgBar) {
    const isImg = editor.isActive("image");
    imgBar.classList.toggle("hidden", !isImg);
    imgBar.classList.toggle("flex", isImg);
  }

  const activeMap: Record<string, boolean> = {
    h1: editor.isActive("heading", { level: 1 }),
    h2: editor.isActive("heading", { level: 2 }),
    h3: editor.isActive("heading", { level: 3 }),
    p: editor.isActive("paragraph"),
    bold: editor.isActive("bold"),
    italic: editor.isActive("italic"),
    underline: editor.isActive("underline"),
    highlight: editor.isActive("highlight"),
    code: editor.isActive("code"),
    bulletList: editor.isActive("bulletList"),
    orderedList: editor.isActive("orderedList"),
    blockquote: editor.isActive("blockquote"),
    codeBlock: editor.isActive("codeBlock"),
    alignLeft: editor.isActive({ textAlign: "left" }),
    alignCenter: editor.isActive({ textAlign: "center" }),
    alignRight: editor.isActive({ textAlign: "right" }),
  };

  toolbar.querySelectorAll<HTMLButtonElement>("[data-cmd]").forEach((btn) => {
    btn.classList.toggle("is-active", Boolean(activeMap[btn.dataset.cmd || ""]));
  });
}

function initEditor() {
  if (editor || !editorRoot || !mountEl) return;

  editor = new Editor({
    element: mountEl,
    extensions: [
      StarterKit,
      Highlight.configure({ multicolor: false }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      DocImage.configure({
        inline: false,
        allowBase64: true,
        resize: { enabled: true, alwaysPreserveAspectRatio: true, minWidth: 80 },
      }),
    ],
    content: editorRoot.dataset.initialHtml || "<p></p>",
    onSelectionUpdate: updateToolbarState,
    onTransaction: updateToolbarState,
    editorProps: {
      handlePaste(_view, event) {
        const dt = event.clipboardData;
        if (!dt) return false;

        const directFile =
          Array.from(dt.files).find((f) => f.type.startsWith("image/")) ||
          Array.from(dt.items)
            .find((i) => i.type.startsWith("image/"))
            ?.getAsFile();
        const plainText = dt.getData("text/plain").trim();

        // 1. Single copied image / screenshot (no accompanying text) -> upload pixels directly
        if (directFile && !plainText) {
          event.preventDefault();
          uploadAndInsert(directFile);
          return true;
        }

        // 2. Mixed rich HTML containing <img> tags (from web pages, Notion, Google Docs, Word)
        const html = dt.getData("text/html");
        if (html && /<img\b/i.test(html)) {
          event.preventDefault();
          resolveHtmlImagesAndInsert(html);
          return true;
        }

        if (directFile) {
          event.preventDefault();
          uploadAndInsert(directFile);
          return true;
        }

        return false;
      },
      handleDrop(_view, event) {
        const files = Array.from(event.dataTransfer?.files ?? []).filter(
          (f) => f.type.startsWith("image/") || f.name.toLowerCase().endsWith(".excalidraw")
        );
        if (!files.length) return false;
        event.preventDefault();
        files.forEach(uploadAndInsert);
        return true;
      },
    },
  });

  updateToolbarState();
}

toolbar?.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-cmd]");
  if (!btn || !editor) return;
  const c = editor.chain().focus();
  const actions: Record<string, () => void> = {
    h1: () => c.toggleHeading({ level: 1 }).run(),
    h2: () => c.toggleHeading({ level: 2 }).run(),
    h3: () => c.toggleHeading({ level: 3 }).run(),
    p: () => c.setParagraph().run(),
    bold: () => c.toggleBold().run(),
    italic: () => c.toggleItalic().run(),
    underline: () => c.toggleUnderline().run(),
    highlight: () => c.toggleHighlight().run(),
    code: () => c.toggleCode().run(),
    bulletList: () => c.toggleBulletList().run(),
    orderedList: () => c.toggleOrderedList().run(),
    blockquote: () => c.toggleBlockquote().run(),
    codeBlock: () => c.toggleCodeBlock().run(),
    alignLeft: () => c.setTextAlign("left").run(),
    alignCenter: () => c.setTextAlign("center").run(),
    alignRight: () => c.setTextAlign("right").run(),
  };
  actions[btn.dataset.cmd || ""]?.();
  updateToolbarState();
});

imgBar?.addEventListener("click", (e) => {
  if (!editor) return;
  const sizeBtn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-img-w]");
  if (sizeBtn) {
    editor.chain().focus().updateAttributes("image", { width: sizeBtn.dataset.imgW }).run();
    return;
  }
  const alignBtn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-img-align]");
  if (alignBtn) {
    editor.chain().focus().updateAttributes("image", { align: alignBtn.dataset.imgAlign }).run();
  }
});

uploadBtn?.addEventListener("click", () => fileInput?.click());
fileInput?.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  fileInput.value = "";
  if (file) await uploadAndInsert(file);
});

editTrigger?.addEventListener("click", () => {
  editorRoot?.classList.remove("hidden");
  rendered?.classList.add("hidden");
  editTrigger.classList.add("hidden");
  initEditor();
});

cancelBtn?.addEventListener("click", () => {
  editorRoot?.classList.add("hidden");
  rendered?.classList.remove("hidden");
  editTrigger?.classList.remove("hidden");
});

saveBtn?.addEventListener("click", async () => {
  if (!editor || !editorRoot) return;
  saveBtn.disabled = true;
  saveBtn.textContent = "Saving...";
  try {
    const res = await fetch(editorRoot.dataset.endpoint || "", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: editor.getHTML(),
        status: (document.getElementById("ed-status") as HTMLSelectElement)?.value,
        summary: (document.getElementById("ed-summary") as HTMLInputElement)?.value,
        githubUrl: (document.getElementById("ed-github") as HTMLInputElement | null)?.value,
      }),
    });
    if (res.ok) window.location.reload();
    else alert("Failed to save notes.");
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = "Save & Log Activity";
  }
});
