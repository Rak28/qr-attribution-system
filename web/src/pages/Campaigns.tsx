import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';

export default function Campaigns() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof api.campaigns>>>([]);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.campaigns().then(setRows).catch((e) => setErr(e.message));
  }, []);

  if (err) return <p className="text-red-600">Error: {err}</p>;

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-6">Campaigns</h1>
      <div className="bg-white border border-gray-200 rounded overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Campaign</th>
              <th className="px-4 py-3 font-medium">Venue</th>
              <th className="px-4 py-3 font-medium">Creators</th>
              <th className="px-4 py-3 font-medium">Redemptions</th>
              <th className="px-4 py-3 font-medium">Ends</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="border-t border-gray-100 hover:bg-gray-50">
                <td className="px-4 py-3">
                  <Link to={`/campaigns/${c.id}`} className="text-accent hover:underline font-medium">
                    {c.name}
                  </Link>
                  <div className="text-xs text-gray-500">{c.description}</div>
                </td>
                <td className="px-4 py-3 text-gray-700">{c.venue_name || '—'}</td>
                <td className="px-4 py-3 tabular-nums">{c.creator_count}</td>
                <td className="px-4 py-3 tabular-nums font-medium">{c.redemption_count}</td>
                <td className="px-4 py-3 text-gray-600">
                  {c.ends_at ? new Date(c.ends_at).toLocaleDateString() : '—'}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                  No campaigns yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
