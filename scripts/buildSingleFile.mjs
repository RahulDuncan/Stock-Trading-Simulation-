import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const indexHtmlPath = path.join(distDir, 'index.html');
const outHtmlPath = path.join(rootDir, 'Market Replay Academy.html');

let html = fs.readFileSync(indexHtmlPath, 'utf8');

// Inline CSS <link rel="stylesheet" ... href="/assets/...">
html = html.replace(
  /<link\s+rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,
  (_match, href) => {
    const assetPath = path.join(distDir, href.replace(/^\//, ''));
    const css = fs.readFileSync(assetPath, 'utf8');
    return `<style>\n${css}\n</style>`;
  }
);

// Extract JS <script type="module" ... src="/assets/..."></script> and inline as classic IIFE before </body>
let inlinedScript = '';
html = html.replace(
  /<script\s+type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g,
  (_match, src) => {
    const assetPath = path.join(distDir, src.replace(/^\//, ''));
    const js = fs.readFileSync(assetPath, 'utf8').replace(/<\/script>/gi, '<\\/script>');
    inlinedScript += `<script>\n(function(){\n${js}\n})();\n</script>\n`;
    return '';
  }
);

// Use a function replacer so $& / $' / $$ in bundled JS are never interpreted
html = html.replace('</body>', () => `${inlinedScript}  </body>`);
fs.writeFileSync(outHtmlPath, html, 'utf8');
console.log(`Built standalone file: ${outHtmlPath}`);
