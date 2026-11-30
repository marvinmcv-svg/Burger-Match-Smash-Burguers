/* Public backend config (safe to ship). The Supabase publishable key is designed to be public:
   row-level security limits it to place_order / track_order. Leave supabaseUrl empty to run
   without a backend: orders then go straight to WhatsApp (no tracking code). */
(function (root, factory) {
  const cfg = factory();
  if (typeof module === "object" && module.exports) module.exports = cfg;
  else root.BM_CONFIG = cfg;
})(typeof self !== "undefined" ? self : this, function () {
  return {
    supabaseUrl: "",          // e.g. "https://<ref>.supabase.co"
    supabaseKey: "",          // publishable (anon) key
    siteUrl: "https://burger-match-cookies.vercel.app",
    trackPath: "/seguimiento/",
  };
});
