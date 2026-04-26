import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Redemptions() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof api.recentRedemptions>>>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const load = () => api.recentRedemptions().then(setRows).catch((e) => setErr(e.message));
    load();
    const interval = setInterval(load, 5000); // Refresh every 5s
    return () => clearInterval(interval);
  }, []);

  if (err) return <p className="text-red-600">Error: {err}</p>;

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-2">Live redemption feed</h1>
      <p className="text-sm text-gray-600 mb-6">Refreshes every 5 seconds.</p>

      <div className="bg-white border border-gray-200 rounded overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">When</th>
              <th className="px-4 py-3 font-medium">Campaign</th>
              <th className="px-4 py-3 font-medium">Creator</th>
              <th className="px-4 py-3 font-medium">Venue</th>
              <th className="px-4 py-3 font-medium">Type</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-gray-100">
                <td className="px-4 py-3 text-gray-600">
                  {new Date(r.redeemed_at).toLocaleString()}
                </td>
                <td className="px-4 py-3 font-medium">{r.campaign_name}</td>
                <td className="px-4 py-3">
                  {r.creator_name}
                  <span className="text-xs text-gray-500 ml-1">@{r.creator_handle}</span>
                </td>
                <td className="px-4 py-3 text-gray-700">{r.venue_name || '—'}</td>
                <td className="px-4 py-3">
                  {r.is_repeat_visit ? (
                    <span className="inline-block px-2 py-0.5 text-xs rounded bg-green-100 text-green-800">
                      Repeat
                    </span>
                  ) : (
                    <span className="inline-block px-2 py-0.5 text-xs rounded bg-blue-100 text-blue-800">
                      New
                    </span>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                  No redemptions yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
