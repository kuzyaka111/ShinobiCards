import { copyFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { loadEnv, type HtmlTagDescriptor } from 'vite';
import { defineConfig } from 'vitest/config';

const MARKDOWN_PACKAGES =
  /node_modules[\\/](?:react-markdown|remark-[\w-]+|rehype-[\w-]+|unified|micromark(?:-[\w-]+)?|mdast-[\w-]+|hast-[\w-]+|unist-[\w-]+|vfile(?:-[\w-]+)?|bail|trough|devlop|parse-entities|property-information|space-separated-tokens|comma-separated-tokens|style-to-object|inline-style-parser|decode-named-character-reference|character-entities[\w-]*|trim-lines|zwitch|longest-streak|ccount|escape-string-regexp|markdown-table|html-url-attributes|is-plain-obj|extend|estree-util-is-identifier-name|@ungap[\\/]structured-clone)[\\/]/;

// Ships next to index.html so an open tab can notice a deploy and reload.
const BUILD_ID = process.env.GITHUB_SHA?.slice(0, 12) ?? Date.now().toString(36);

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const supabaseOrigin = readOrigin(env.VITE_SUPABASE_URL);

  return {
    base: env.VITE_BASE_PATH ?? '/',
    plugins: [
      react(),
      {
        name: 'shinobicards-html',
        transformIndexHtml(html) {
          const tags: HtmlTagDescriptor[] = [
            {
              tag: 'meta',
              attrs: { name: 'sc-build', content: BUILD_ID },
              injectTo: 'head',
            },
          ];
          if (supabaseOrigin) {
            tags.push(
              {
                tag: 'link',
                attrs: { rel: 'preconnect', href: supabaseOrigin, crossorigin: 'anonymous' },
                injectTo: 'head-prepend',
              },
              {
                tag: 'link',
                attrs: { rel: 'dns-prefetch', href: supabaseOrigin },
                injectTo: 'head-prepend',
              },
            );
          }
          return { html, tags };
        },
        // GitHub Pages serves 404.html for every unknown path. Ship the app
        // shell there so deep links (including character sheets opened in a new
        // tab) boot directly instead of redirecting and reloading the page.
        closeBundle() {
          const dist = join(process.cwd(), 'dist');
          const index = join(dist, 'index.html');
          if (existsSync(index)) {
            copyFileSync(index, join(dist, '404.html'));
            writeFileSync(join(dist, 'version.json'), JSON.stringify({ build: BUILD_ID }));
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      css: true,
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'react-vendor',
                test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/,
              },
              { name: 'supabase-vendor', test: /node_modules[\\/]@supabase[\\/]/ },
              { name: 'tanstack-vendor', test: /node_modules[\\/]@tanstack[\\/]/ },
              // Validation is only used by the lazy archive importer.
              { name: 'zod-vendor', test: /node_modules[\\/]zod[\\/]/ },
              // Markdown is only used by the Codex page. Keep it out of the
              // initial vendor chunk so login and the archive never download it.
              { name: 'markdown-vendor', test: MARKDOWN_PACKAGES },
              { name: 'vendor', test: /node_modules[\\/]/ },
            ],
          },
        },
      },
    },
  };
});

function readOrigin(value: string | undefined): string | null {
  if (!value) {
    return null;
  }
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}
