/**
 * Daily traffic for one Cloudflare zone from the GraphQL Analytics API.
 * Needs CLOUDFLARE_ANALYTICS_TOKEN (a token with only "Zone > Analytics > Read")
 * and CLOUDFLARE_ZONE_ID. Returns null when either is missing, so the dashboard
 * still works without it.
 */
export interface TrafficDay {
  date: string;
  requests: number;
  pageViews: number;
  visitors: number;
}

export interface CloudflareTraffic {
  days: TrafficDay[];
  topCountries: { country: string; requests: number }[];
}

const QUERY = `query ($zone: String!, $since: Date!, $until: Date!) {
  viewer {
    zones(filter: { zoneTag: $zone }) {
      httpRequests1dGroups(limit: 31, filter: { date_geq: $since, date_leq: $until }, orderBy: [date_ASC]) {
        dimensions { date }
        sum { requests pageViews countryMap { clientCountryName requests } }
        uniq { uniques }
      }
    }
  }
}`;

interface Group {
  dimensions: { date: string };
  sum: { requests: number; pageViews: number; countryMap: { clientCountryName: string; requests: number }[] };
  uniq: { uniques: number };
}

export async function cloudflareTraffic(days = 30): Promise<CloudflareTraffic | null> {
  const token = process.env.CLOUDFLARE_ANALYTICS_TOKEN;
  const zone = process.env.CLOUDFLARE_ZONE_ID;
  if (!token || !zone) return null;

  const until = new Date();
  const since = new Date(until.getTime() - (days - 1) * 86_400_000);
  const res = await fetch('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { zone, since: since.toISOString().slice(0, 10), until: until.toISOString().slice(0, 10) } }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Cloudflare analytics returned ${res.status}`);
  const body = (await res.json()) as { data?: { viewer: { zones: { httpRequests1dGroups: Group[] }[] } }; errors?: { message: string }[] | null };
  if (body.errors?.length || !body.data) throw new Error(`Cloudflare analytics error: ${body.errors?.[0]?.message ?? 'no data'}`);

  const groups = body.data.viewer.zones[0]?.httpRequests1dGroups ?? [];
  const countries = new Map<string, number>();
  for (const g of groups) for (const c of g.sum.countryMap) countries.set(c.clientCountryName, (countries.get(c.clientCountryName) ?? 0) + c.requests);

  return {
    days: groups.map((g) => ({ date: g.dimensions.date, requests: g.sum.requests, pageViews: g.sum.pageViews, visitors: g.uniq.uniques })),
    topCountries: [...countries.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([country, requests]) => ({ country, requests })),
  };
}
