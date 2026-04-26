import { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { api } from '../lib/api';

export default function Overview() {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.overview>> | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.overview().then(setData).catch((e) => setErr(e.message));
  }, []);

  if (err) return <p className="text-red-600">Error: {err}</p>;
  if (!data) return <p className="text-gray-500">Loading...</p>;

  const t = data.totals;
  const scans = parseInt(t.total_scans, 10);
  const redemptions = parseInt(t.total_redemptions, 10);
  const conversionRate = scans > 0 ? ((redemptions / scans) * 100).toFixed(1) : '0.0';

  const chartData = data.daily.map((d) => ({
    day: new Date(d.day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    redemptions: parseInt(d.redemptions, 10),
  }));

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-6">Overview</h1>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
        <Stat label="Campaigns" value={t.total_campaigns} />
        <Stat label="Creators" value={t.total_creators} />
        <Stat label="Total Scans" value={t.total_scans} />
        <Stat label="Redemptions" value={t.total_redemptions} />
        <Stat label="Conversion" value={`${conversionRate}%`} />
      </div>

      <div className="bg-white border border-gray-200 rounded p-6">
        <h2 className="text-lg font-medium mb-4">Redemptions (last 30 days)</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="day" stroke="#666" fontSize={12} />
              <YAxis stroke="#666" fontSize={12} allowDecimals={false} />
              <Tooltip />
              <Line type="monotone" dataKey="redemptions" stroke="#c65d3a" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mt-6 bg-white border border-gray-200 rounded p-6">
        <h2 className="text-lg font-medium mb-2">Repeat visits</h2>
        <p className="text-gray-600 text-sm mb-2">
          Customers returning to the venue after their initial creator-driven redemption. One of the strongest
          signals that influencer spend is converting to durable customer value, not just first-touch traffic.
        </p>
        <p className="text-3xl font-semibold">{t.repeat_visits}</p>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white border border-gray-200 rounded p-4">
      <p className="text-xs uppercase tracking-wide text-gray-500">{label}</p>
      <p className="text-2xl font-semibold mt-1">{value}</p>
    </div>
  );
}
