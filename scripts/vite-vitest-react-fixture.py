"""Configured React application used by the installed package-script smoke."""

PLUGIN = {"@vitejs/plugin-react": "6.3.1"}
PACKAGES = {
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "jsdom": "26.1.0",
    "@types/react": "19.3.3",
    "@types/react-dom": "19.3.0",
}

VITE_CONFIG = """import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
});
"""
VITEST_CONFIG = """import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: { environment: 'jsdom' },
});
"""
WARNING = "React build plugin diagnostic with two  spaces"
OPAQUE_VITE_CONFIG = VITE_CONFIG.replace(
    "plugins: [react()]",
    f"""plugins: [react(), {{
    name: 'lean-proof-warning',
    buildStart() {{ this.warn({WARNING!r}); }},
  }}]""",
)


def configure(project):
    (project / "vite.config.ts").write_text(VITE_CONFIG, encoding="utf-8")
    (project / "vitest.config.ts").write_text(VITEST_CONFIG, encoding="utf-8")
    (project / "opaque-vite.config.txt").write_text(OPAQUE_VITE_CONFIG, encoding="utf-8")


def application(project):
    (project / "index.html").write_text(
        '<div id="app"></div><script type="module" src="/main.ts"></script>\n', encoding="utf-8")
    (project / "main.ts").write_text(
        "import { bootstrap } from './app.tsx';\n"
        "import './style.css';\n"
        "bootstrap(document.getElementById('app')!);\n"
        "document.body.onclick = () => void import('./lazy.ts');\n", encoding="utf-8")
    (project / "app.tsx").write_text(
        "import { createRoot } from 'react-dom/client';\n"
        "export function Counter({ value }: { value: number }) { return <button>Count: {value}</button>; }\n"
        "export function bootstrap(host: HTMLElement) { createRoot(host).render(<Counter value={1} />); }\n",
        encoding="utf-8")
    (project / "alpha.test.tsx").write_text(
        "import { flushSync } from 'react-dom';\n"
        "import { createRoot } from 'react-dom/client';\n"
        "import { expect, test } from 'vitest';\n"
        "import { Counter } from './app.tsx';\n"
        "test('renders into jsdom', () => {\n"
        "  const host = document.createElement('div');\n"
        "  const root = createRoot(host);\n"
        "  flushSync(() => root.render(<Counter value={3} />));\n"
        "  expect(host.querySelector('button')?.textContent).toBe('Count: 3');\n"
        "  root.unmount();\n"
        "});\n", encoding="utf-8")
    (project / "beta.test.tsx").write_text(
        "import { renderToStaticMarkup } from 'react-dom/server';\n"
        "import { expect, test } from 'vitest';\n"
        "import { Counter } from './app.tsx';\n"
        "test('renders markup', () => {\n"
        "  expect(renderToStaticMarkup(<Counter value={4} />)).toBe('<button>Count: 4</button>');\n"
        "});\n", encoding="utf-8")
