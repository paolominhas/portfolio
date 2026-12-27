/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  // Make the root domain available to middleware at runtime
  env: {
    ROOT_DOMAIN: process.env.ROOT_DOMAIN || "paolo.org.uk",
  },

    async redirects() {
    return [
      { source: "/goals", destination: "https://partitura.paolo.org.uk/", permanent: false },
      // The detector pages moved to the physics site; keep old links working.
      { source: "/projects/hibeam/:page(interactive|simulation)", destination: "https://physics.paolo.org.uk/research/mphys/:page", permanent: true },
    ];
  },
};

export default nextConfig;
