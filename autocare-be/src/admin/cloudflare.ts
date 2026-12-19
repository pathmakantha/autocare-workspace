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

export class CloudflareTrafficUnavailable extends Error {}

export async function cloudflareTraffic(days = 30): Promise<CloudflareTraffic | null> {
  const token = process.env.CLOUDFLARE_ANALYTICS_TOKEN?.trim();
  const zone = process.env.CLOUDFLARE_ZONE_ID?.trim();
  if (!token || !zone) return null;
  const zoneUnavailable = "Website traffic unavailable. Check that the domain’s zone ID and the analytics token’s zone access match.";
  if (!/^[0-9a-f]{32}$/i.test(zone)) throw new CloudflareTrafficUnavailable(zoneUnavailable);

  const until = new Date();
  const since = new Date(until.getTime() - (days - 1) * 86_400_000);
  const res = await fetch('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { zone, since: since.toISOString().slice(0, 10), until: until.toISOString().slice(0, 10) } }),
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 401 || res.status === 403) throw new CloudflareTrafficUnavailable(zoneUnavailable);
  if (!res.ok) throw new CloudflareTrafficUnavailable('Website traffic unavailable. Cloudflare could not return analytics.');
  const body = (await res.json()) as { data?: { viewer?: { zones?: { httpRequests1dGroups?: Group[] }[] } }; errors?: { message: string }[] | null };
  if (body.errors?.length) {
    if (body.errors.some(({ message }) => /zone not found|permission|not autho[rz]ized/i.test(message))) {
      throw new CloudflareTrafficUnavailable(zoneUnavailable);
    }
    throw new CloudflareTrafficUnavailable('Website traffic unavailable. Cloudflare could not return analytics.');
  }
  const zoned = body.data?.viewer?.zones?.[0];
  if (!zoned) throw new CloudflareTrafficUnavailable(zoneUnavailable);
  const groups = zoned.httpRequests1dGroups;
  if (!Array.isArray(groups) || groups.length === 0) {
    throw new CloudflareTrafficUnavailable('Website traffic unavailable. Cloudflare returned no daily data for this period.');
  }

  const countries = new Map<string, number>();
  for (const g of groups) for (const c of g.sum.countryMap) countries.set(c.clientCountryName, (countries.get(c.clientCountryName) ?? 0) + c.requests);

  return {
    days: groups.map((g) => ({ date: g.dimensions.date, requests: g.sum.requests, pageViews: g.sum.pageViews, visitors: g.uniq.uniques })),
    topCountries: [...countries.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([country, requests]) => ({ country, requests })),
  };
}
