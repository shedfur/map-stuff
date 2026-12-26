export default {
  experimental: { outputFileTracingIncludes: { "/api/admin/*": ["./data/edges.gz"] } },
  async redirects() {
    return [
      {
        source: "/expressways/:path*",
        destination: "/expressway/:path*",
        permanent: false,
      },
      {
        source: "/groups/:slug",
        destination: "/projects/:slug",
        permanent: false,
      },
      {
        source: "/proposed/:slug",
        destination: "/projects/:slug",
        permanent: false,
      },
      { source: "/proposed", destination: "/projects", permanent: false },
    ];
  },
};
