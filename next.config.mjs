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
    return [{ source: "/goals", destination: "https://partitura.paolo.org
  .uk/", permanent: false }];
  },
};

export default nextConfig;
