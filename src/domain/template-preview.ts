import { buildUiPreviewSrcdoc } from "./browser-runner";
import type { ProjectRepoFile, WorkspaceTemplate } from "./types";

const PREVIEW_CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none';" />`;

/**
 * Self-contained micro-React runtime (no external CDN needed, works offline under strict CSP).
 * Supports functional components, Fragment, useState, useEffect, useMemo, style objects,
 * className, disabled, checked/value, and onClick/onChange event handlers while keeping input focus intact.
 */
export const MINI_REACT_SHIM_SOURCE = `
export const Fragment = Symbol("Fragment");
let currentHooks = null;
let hookCursor = 0;
let rootComponent = null;
let rootContainer = null;
let pendingEffects = [];

export function useState(initial) {
  const hooks = currentHooks;
  const idx = hookCursor++;
  if (idx >= hooks.length) {
    hooks[idx] = typeof initial === "function" ? initial() : initial;
  }
  const setState = (next) => {
    const resolved = typeof next === "function" ? next(hooks[idx]) : next;
    if (!Object.is(hooks[idx], resolved)) {
      hooks[idx] = resolved;
      rerender();
    }
  };
  return [hooks[idx], setState];
}

export function useMemo(factory, deps) {
  const hooks = currentHooks;
  const idx = hookCursor++;
  const prev = hooks[idx];
  const changed = !prev || !deps || deps.some((d, i) => !Object.is(d, prev.deps[i]));
  if (changed) {
    const value = factory();
    hooks[idx] = { value, deps: deps ? deps.slice() : null };
    return value;
  }
  return prev.value;
}

export function useEffect(effect, deps) {
  const hooks = currentHooks;
  const idx = hookCursor++;
  const prev = hooks[idx];
  const changed = !prev || !deps || deps.some((d, i) => !Object.is(d, prev.deps[i]));
  if (changed) {
    hooks[idx] = { deps: deps ? deps.slice() : null, cleanup: prev && prev.cleanup };
    pendingEffects.push(() => {
      if (typeof hooks[idx].cleanup === "function") {
        try { hooks[idx].cleanup(); } catch {}
      }
      const c = effect();
      hooks[idx].cleanup = typeof c === "function" ? c : null;
    });
  }
}

function flatten(arr, out = []) {
  for (const item of arr) {
    if (Array.isArray(item)) flatten(item, out);
    else if (item !== null && item !== undefined && typeof item !== "boolean") out.push(item);
  }
  return out;
}

export function createElement(type, props, ...children) {
  const merged = Object.assign({}, props || {});
  const flatChildren = flatten(children);
  if (flatChildren.length > 0) merged.children = flatChildren;
  else if (Array.isArray(merged.children)) merged.children = flatten(merged.children);
  return { type, props: merged };
}

const compHookStore = new Map();
const compFnIds = new WeakMap();
let nextCompFnId = 1;
let renderedHookKeys = null;
function getFnId(fn) {
  let id = compFnIds.get(fn);
  if (!id) {
    id = nextCompFnId++;
    compFnIds.set(fn, id);
  }
  return id;
}
function getChildPath(parentPath, ch, idx) {
  if (ch && typeof ch === "object" && ch.props && ch.props.key !== undefined && ch.props.key !== null) {
    return parentPath + "/k:" + String(ch.props.key);
  }
  return parentPath + "/" + idx;
}
function renderVNode(vnode, path = "root") {
  if (vnode === null || vnode === undefined || typeof vnode === "boolean") {
    return document.createTextNode("");
  }
  if (typeof vnode === "string" || typeof vnode === "number") {
    return document.createTextNode(String(vnode));
  }
  if (Array.isArray(vnode)) {
    const frag = document.createDocumentFragment();
    const flat = flatten(vnode);
    for (let i = 0; i < flat.length; i++) {
      frag.appendChild(renderVNode(flat[i], getChildPath(path, flat[i], i)));
    }
    return frag;
  }
  if (vnode.type === Fragment) {
    const frag = document.createDocumentFragment();
    const children = vnode.props.children || [];
    for (let i = 0; i < children.length; i++) {
      frag.appendChild(renderVNode(children[i], getChildPath(path, children[i], i)));
    }
    return frag;
  }
  if (typeof vnode.type === "function") {
    const fn = vnode.type;
    const hookKey = path + "::" + getFnId(fn);
    if (!compHookStore.has(hookKey)) compHookStore.set(hookKey, []);
    const hooks = compHookStore.get(hookKey);
    if (renderedHookKeys) renderedHookKeys.add(hookKey);
    const prevH = currentHooks;
    const prevC = hookCursor;
    currentHooks = hooks;
    hookCursor = 0;
    let out;
    try {
      out = fn(vnode.props || {});
    } finally {
      currentHooks = prevH;
      hookCursor = prevC;
    }
    return renderVNode(out, hookKey);
  }

  const el = document.createElement(String(vnode.type));
  const props = vnode.props || {};
  for (const [k, v] of Object.entries(props)) {
    if (k === "children" || k === "key" || v === undefined || v === null) continue;
    if (k === "className") {
      el.setAttribute("class", String(v));
    } else if (k === "style" && typeof v === "object") {
      for (const [sk, sv] of Object.entries(v)) {
        if (typeof sv === "number" && !/^(opacity|zIndex|fontWeight|flex|flexGrow|flexShrink|lineHeight|order)$/i.test(sk)) {
          el.style[sk] = sv + "px";
        } else if (sv !== undefined && sv !== null) {
          el.style[sk] = String(sv);
        }
      }
    } else if (k.startsWith("on") && typeof v === "function") {
      const ev = k.slice(2).toLowerCase();
      el.addEventListener(ev === "change" && (el.tagName === "INPUT" || el.tagName === "TEXTAREA") ? "input" : ev, v);
    } else if (k === "value") {
      el.value = String(v);
    } else if (k === "checked" || k === "disabled") {
      el[k] = Boolean(v);
    } else if (typeof v === "boolean") {
      if (v) el.setAttribute(k, "");
    } else {
      el.setAttribute(k, String(v));
    }
  }
  const children = props.children || [];
  for (let i = 0; i < children.length; i++) {
    el.appendChild(renderVNode(children[i], getChildPath(path, children[i], i)));
  }
  return el;
}

function rerender() {
  if (!rootComponent || !rootContainer) return;
  const active = document.activeElement;
  const activeTag = active && active.tagName ? active.tagName.toUpperCase() : null;
  const activeKey = active && active.getAttribute ? active.getAttribute("data-rl-key") : null;
  let activeIdx = -1;
  if (activeTag && (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT")) {
    const candidates = rootContainer.querySelectorAll(activeTag.toLowerCase());
    for (let i = 0; i < candidates.length; i++) {
      if (candidates[i] === active) {
        activeIdx = i;
        break;
      }
    }
  }
  const selStart = active && "selectionStart" in active ? active.selectionStart : null;
  pendingEffects = [];
  renderedHookKeys = new Set();
  const dom = renderVNode(createElement(rootComponent, {}), "root");
  for (const [key, hooks] of compHookStore.entries()) {
    if (!renderedHookKeys.has(key)) {
      for (const h of hooks) {
        if (h && typeof h.cleanup === "function") {
          try { h.cleanup(); } catch {}
        }
      }
      compHookStore.delete(key);
    }
  }
  renderedHookKeys = null;
  rootContainer.innerHTML = "";
  rootContainer.appendChild(dom);
  let nextFocus = null;
  if (activeKey) {
    const keyed = rootContainer.querySelectorAll("[data-rl-key]");
    for (let i = 0; i < keyed.length; i++) {
      if (keyed[i].getAttribute("data-rl-key") === activeKey) {
        nextFocus = keyed[i];
        break;
      }
    }
  }
  if (
    !nextFocus &&
    activeTag &&
    (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") &&
    activeIdx >= 0
  ) {
    const nextCandidates = rootContainer.querySelectorAll(activeTag.toLowerCase());
    nextFocus = nextCandidates[activeIdx] || null;
  }
  if (nextFocus && nextFocus.focus) {
    nextFocus.focus();
    if (selStart !== null && nextFocus.setSelectionRange) {
      try { nextFocus.setSelectionRange(selStart, selStart); } catch {}
    }
  }
  for (const eff of pendingEffects) eff();
}

export function mountRoot(Component, container) {
  rootComponent = Component;
  rootContainer = container;
  rerender();
}

export default {
  Fragment,
  createElement,
  useState,
  useMemo,
  useEffect,
  mountRoot,
};
`;

/**
 * Generates an interactive sandboxed srcdoc from an esbuild-bundled IIFE React script.
 */
export function buildReactBundleSrcdoc(compiledBundleJs: string, extraCss = ""): string {
  const safeJs = compiledBundleJs.replace(/<\/script(?=[\s/>])/gi, "<\\/script");
  return `<!doctype html>
<html lang="en">
<head>
${PREVIEW_CSP}
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<style>
  * { box-sizing: border-box; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; }
  body { margin: 0; padding: 14px; background: #f8f5ee; color: #2b2a27; }
  input, select, textarea { border: 2px solid #2b2a27; border-radius: 6px; padding: 6px 10px; font-size: 13px; background: #fff; color: #111; }
  button { background: #3554f5; color: #fff; border: 2px solid #2b2a27; border-radius: 6px; padding: 6px 12px; font-size: 12px; font-weight: 700; cursor: pointer; }
  button:disabled { opacity: 0.5; cursor: not-allowed; }
  .card { background: #fff; border: 2px solid #2b2a27; border-radius: 8px; padding: 12px; box-shadow: 2px 2px 0 #2b2a27; }
  .badge-error { display: inline-block; background: #fa9387; color: #111; border: 2px solid #2b2a27; border-radius: 4px; padding: 3px 8px; font-size: 12px; font-weight: 800; }
  ${extraCss}
</style>
</head>
<body>
  <div id="root"></div>
  <script>
    try {
      ${safeJs}
    } catch (err) {
      var r = document.getElementById("root");
      if (r) {
        var box = document.createElement("div");
        box.style.cssText = "padding:12px;border:2px solid #b91c1c;background:#fef2f2;color:#991b1b;border-radius:6px;font-family:monospace;font-size:12px";
        var strong = document.createElement("strong");
        strong.textContent = "Render Error: ";
        box.appendChild(strong);
        box.appendChild(document.createTextNode(String(err && err.message ? err.message : err)));
        r.innerHTML = "";
        r.appendChild(box);
      }
    }
  </script>
</body>
</html>`;
}

/**
 * Resolves the best runnable code file for a template if the user currently
 * has README.md, package.json, or a seed/config file selected.
 */
export function resolveRunnableTemplateFile(
  template: WorkspaceTemplate,
  files: ProjectRepoFile[],
  activeFile?: ProjectRepoFile
): ProjectRepoFile | undefined {
  if (!files || files.length === 0) return undefined;
  const fallbackDefault =
    files.find((f) => f.path === template.defaultActiveFile) ?? files[0];

  if (!activeFile) return fallbackDefault;

  if (template.engine === "node-rest") {
    return files.find((f) => f.path === "routes/orders.ts") ?? fallbackDefault;
  }
  if (template.engine === "esbuild-react") {
    return files.find((f) => f.path.endsWith("App.tsx")) ?? fallbackDefault;
  }
  if (template.engine === "mingo-mongo") {
    if (activeFile.path.endsWith("_pipeline.json") || activeFile.path.includes("queries/")) {
      return activeFile;
    }
    return files.find((f) => f.path.endsWith("_pipeline.json")) ?? fallbackDefault;
  }
  if (template.engine === "pglite-postgres") {
    if (activeFile.language === "sql") return activeFile;
    return files.find((f) => f.language === "sql") ?? fallbackDefault;
  }

  const nonExecPaths = /\.(md|yml|yaml|xml)$/i.test(activeFile.path) ||
    activeFile.path.endsWith("package.json") ||
    activeFile.path.endsWith("devcontainer.json") ||
    activeFile.path.endsWith("requirements.txt");

  if (!nonExecPaths) {
    return activeFile;
  }

  return (
    files.find(
      (f) =>
        !/\.(md|yml|yaml|xml|txt)$/i.test(f.path) &&
        !f.path.endsWith("package.json") &&
        !f.path.endsWith("devcontainer.json")
    ) ?? fallbackDefault
  );
}

/**
 * Combines HTML + project CSS + interactive JS files safely for multi-file HTML preview.
 */
export function buildCombinedHtmlSrcdoc(
  files: ProjectRepoFile[],
  activeFile?: ProjectRepoFile
): string {
  const htmlFile =
    (activeFile?.language === "html" ? activeFile : undefined) ??
    files.find((f) => f.language === "html") ??
    files[0];

  const cssBlocks = files
    .filter((f) => f.path.endsWith(".css"))
    .map((f) => f.content)
    .join("\n");

  const jsBlocks = files
    .filter(
      (f) =>
        f.path.endsWith(".js") &&
        !/tests?\//i.test(f.path)
    )
    .map((f) => f.content)
    .join("\n");

  const baseHtml = htmlFile?.content ?? "<div>Empty HTML</div>";
  if (/^<!doctype html|<html[\s>]/i.test(baseHtml.trim())) {
    let fullHtml = baseHtml;
    if (cssBlocks) {
      const styleTag = `<style>\n${cssBlocks}\n</style>\n`;
      fullHtml = /<\/head>/i.test(fullHtml)
        ? fullHtml.replace(/<\/head>/i, () => `${styleTag}</head>`)
        : `${styleTag}${fullHtml}`;
    }
    if (jsBlocks) {
      const scriptTag = `<script>\n${jsBlocks}\n</script>\n`;
      fullHtml = /<\/body>/i.test(fullHtml)
        ? fullHtml.replace(/<\/body>/i, () => `${scriptTag}</body>`)
        : `${fullHtml}\n${scriptTag}`;
    }
    return buildUiPreviewSrcdoc(fullHtml);
  }

  const combined = `${cssBlocks ? `<style>\n${cssBlocks}\n</style>\n` : ""}${baseHtml}${jsBlocks ? `\n<script>\n${jsBlocks}\n</script>` : ""}`;
  return buildUiPreviewSrcdoc(combined);
}
