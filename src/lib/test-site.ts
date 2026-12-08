/** The test site: test.docketplanner.me and its Vercel preview addresses
 * (never the live docket-self.vercel.app). Shared by robots.txt, the root
 * layout's robots meta and the test-site badge rules. */
export const TEST_HOST = "test.docketplanner.me";

export function isTestSiteHost(host: string): boolean {
  const h = host.toLowerCase().split(":")[0];
  if (h === TEST_HOST) return true;
  return h.endsWith(".vercel.app") && !h.startsWith("docket-self");
}
