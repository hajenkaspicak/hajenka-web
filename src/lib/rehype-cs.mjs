// Česká typografie: nezlomitelná mezera za jednopísmennými předložkami a spojkami
// (k, s, v, z, o, u, a, i) a mezi číslem a jednotkou (500 Kč, 10 %, 3 km, 80 m),
// aby nezůstávaly na konci řádku. Text v administraci se píše s obyčejnými mezerami.
const NBSP = '\u00a0';
const SINGLE = /(?<=^|[\s\u00a0(„"“'‚\/–—-])([KkSsVvZzOoUuAaIi]) +(?=\S)/g;
const UNIT = /(\d) +(Kč|EUR|€|km|m|%|osob|noc)(?=[\s\u00a0,.;:!?)/]|$)/g;

export function czechSpaces(text) {
  return String(text).replace(SINGLE, `$1${NBSP}`).replace(UNIT, `$1${NBSP}$2`);
}

function walk(node, fn) {
  if (node.type === 'text') node.value = fn(node.value);
  else if (node.children && node.tagName !== 'code' && node.tagName !== 'pre') node.children.forEach((c) => walk(c, fn));
}

// Pro texty v Markdownu (běží při jejich převodu)
export function rehypeCzechSpaces() {
  return (tree) => walk(tree, czechSpaces);
}

// Úprava hotových stránek po sestavení: ošetří všechen viditelný text,
// i ten z polí administrace (nadpisy, štítky, ceník, recenze, patička).
// Značky HTML, atributy, skripty, styly a kód nechává beze změny.
const PROTECTED = /(<(script|style|pre|code|textarea)\b[\s\S]*?<\/\2\s*>|<!--[\s\S]*?-->)/gi;
export function fixHtml(html) {
  let changed = 0;
  const fixText = (chunk) =>
    chunk.split(/(<[^>]*>)/).map((part) => {
      if (part.startsWith('<') || !part.trim()) return part;
      const fixed = czechSpaces(part);
      if (fixed !== part) changed++;
      return fixed;
    }).join('');
  // Skripty, styly, kód a komentáře se přeskočí celé, zbytek se upraví jen mimo značky HTML.
  let out = '';
  let last = 0;
  for (const m of html.matchAll(PROTECTED)) {
    out += fixText(html.slice(last, m.index)) + m[0];
    last = m.index + m[0].length;
  }
  out += fixText(html.slice(last));
  return { html: out, changed };
}

export function czechTypography() {
  return {
    name: 'czech-typography',
    hooks: {
      'astro:build:done': async ({ dir, logger }) => {
        const { readdir, readFile, writeFile } = await import('node:fs/promises');
        const { fileURLToPath } = await import('node:url');
        const { join, relative } = await import('node:path');
        const root = fileURLToPath(dir);
        let pages = 0;
        async function visit(folder) {
          for (const e of await readdir(folder, { withFileTypes: true })) {
            const p = join(folder, e.name);
            if (e.isDirectory()) { if (relative(root, p) !== 'admin') await visit(p); }
            else if (e.name.endsWith('.html')) {
              const { html, changed } = fixHtml(await readFile(p, 'utf8'));
              if (changed) { await writeFile(p, html); pages++; }
            }
          }
        }
        await visit(root);
        logger.info(`Nezlomitelné mezery za předložkami doplněny v ${pages} stránkách`);
      },
    },
  };
}
