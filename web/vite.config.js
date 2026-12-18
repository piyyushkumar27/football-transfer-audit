import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const motionPreviewProfile = process.env.AUDIT_MOTION_PREVIEW === '1';
const isGitHubPages = process.env.GITHUB_PAGES === 'true';

export default defineConfig({
  base: isGitHubPages ? '/football-transfer-audit/' : '/',
  plugins: [
    react(),
    {
      name: 'audit-motion-preview-profile',
      apply: 'serve',
      transformIndexHtml(html) {
        if (!motionPreviewProfile) return html;
        const script = `<script>
          Object.defineProperty(navigator, 'deviceMemory', { configurable: true, value: 8 });
          Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 8 });
          if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            localStorage.setItem('effects-mode', 'full');
            localStorage.setItem('motion-off', 'false');
          }
        </script>`;
        return html.replace('<head>', `<head>${script}`);
      },
    },
  ],
  server: { host: '0.0.0.0', allowedHosts: true },
  preview: { host: '0.0.0.0', allowedHosts: true },
});
