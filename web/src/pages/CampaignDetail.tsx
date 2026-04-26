import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { api } from '../lib/api';

export default function CampaignDetail() {
  const { id } = useParams<{ id: string }>();
  const campaignId = parseInt(id || '0', 10);
  const [campaign, setCampaign] = useState<Awaited<ReturnType<typeof api.campaign>> | null>(null);
  const [funnel, setFunnel] = useState<Awaited<ReturnType<typeof api.funnel>> | null>(null);
  const [creators, setCreators] = useState<Awaited<ReturnType<typeof api.campaignCreators>>>([]);

  useEffect(() => {
    api.campaign(campaignId).then(setCampaign);
    api.funnel(campaignId).then(setFunnel);
    api.campaignCreators(campaignId).then(setCreators);
  }, [campaignId]);

  if (!campaign || !funnel) return <p className="text-gray-500">Loading...</p>;

  const scans = parseInt(funnel.scans, 10);
  const redemptions = parseInt(funnel.redemptions, 10);
  const repeats = parseInt(funnel.repeat_visits, 10);

  const funnelData = [
    { stage: 'Scans', count: scans },
    { stage: 'Redemptions', count: redemptions },
    { stage: 'Repeat Visits', count: repeats },
  ];

  const scanToRedeem = scans > 0 ? ((redemptions / scans) * 100).toFixed(1) : '0.0';
  const redeemToRepeat = redemptions > 0 ? ((repeats / redemptions) * 100).toFixed(1) : '0.0';

  return (
    <div>
      <h1 className="text-2xl font-semibold">{campaign.name}</h1>
      <p className="text-gray-600 mb-6">{campaign.venue_name}</p>

      <div className="grid md:grid-cols-2 gap-6 mb-6">
        <div className="bg-white border border-gray-200 rounded p-6">
          <h2 className="text-lg font-medium mb-4">Conversion funnel</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis dataKey="stage" stroke="#666" fontSize={12} />
                <YAxis stroke="#666" fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#c65d3a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded p-6">
          <h2 className="text-lg font-medium mb-4">Drop-off rates</h2>
          <div className="space-y-4">
            <FunnelRow from="Scan" to="Redemption" rate={scanToRedeem} />
            <FunnelRow from="Redemption" to="Repeat visit" rate={redeemToRepeat} />
          </div>
          <p className="text-xs text-gray-500 mt-4">
            A signed QR token is issued to each enrolled creator. On scan, the token is verified (HMAC-SHA256 +
            expiry + nonce) before a redemption is recorded, preventing replay attacks.
          </p>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-medium">Per-creator performance</h2>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Creator</th>
              <th className="px-4 py-3 font-medium">Followers</th>
              <th className="px-4 py-3 font-medium">Scans</th>
              <th className="px-4 py-3 font-medium">Redemptions</th>
              <th className="px-4 py-3 font-medium">Repeat</th>
              <th className="px-4 py-3 font-medium">Conv.</th>
            </tr>
          </thead>
          <tbody>
            {creators.map((c) => {
              const scanN = parseInt(c.scans, 10);
              const redN = parseInt(c.redemptions, 10);
              const conv = scanN > 0 ? ((redN / scanN) * 100).toFixed(1) : '—';
              return (
                <tr key={c.creator_id} className="border-t border-gray-100">
                  <td className="px-4 py-3">
                    <div className="font-medium">{c.name}</div>
                    <div className="text-xs text-gray-500">@{c.handle} · {c.platform}</div>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{c.follower_count.toLocaleString()}</td>
                  <td className="px-4 py-3 tabular-nums">{c.scans}</td>
                  <td className="px-4 py-3 tabular-nums font-medium">{c.redemptions}</td>
                  <td className="px-4 py-3 tabular-nums">{c.repeat_visits}</td>
                  <td className="px-4 py-3 tabular-nums">{conv === '—' ? conv : `${conv}%`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FunnelRow({ from, to, rate }: { from: string; to: string; rate: string }) {
  return (
    <div>
      <div className="flex justify-between text-sm mb-1">
        <span className="text-gray-700">{from} → {to}</span>
        <span className="font-medium">{rate}%</span>
      </div>
      <div className="h-2 bg-gray-100 rounded overflow-hidden">
        <div className="h-full bg-accent" style={{ width: `${rate}%` }} />
      </div>
    </div>
  );
}
