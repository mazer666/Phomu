import type { NextConfig } from 'next';

// The single source of the security headers. The Cloudflare Pages deployment
// writes the same list into public/_headers (scripts/generate-cloudflare-headers.mjs).
import { basePath, securityHeaders } from './config/security-headers.mjs';

/**
 * The headers themselves live in `config/security-headers.mjs`, because the
 * same list has to reach the browser on a Next.js server **and** on
 * Cloudflare Pages (through the generated `public/_headers`).
 */

const nextConfig: NextConfig = {
  output: 'export',
  basePath,
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  // WHY the agent files are off: Next.js writes a managed block into
  // `AGENTS.md` on every `next dev` and `next build`. The write happens in
  // the root of the repository, and the watcher of the bundler takes every
  // change there as a reason to reload the page that is open. In the test
  // suite that reload detaches the elements the tests are about to click,
  // and the run fails with a symptom that has nothing to do with the
  // product ("element was detached from the DOM, retrying"). The
  // repository has its own instructions for agents in `AGENTS.md`; a
  // generated block must not compete with them.
  agentRules: false,
  experimental: {
    // WHY the upgrade reminders are off: the same mechanism writes a second
    // managed block, and a reminder that changes the version of the
    // framework belongs to the owner, not to a build.
    agentUpgrade: false,
  },
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
