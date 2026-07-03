import { useEffect, useMemo, useState, useCallback, type CSSProperties } from 'react';
import { getLaunches, fetchVisitStats, type LaunchRecord } from '../api';

interface DashboardProps {
  onNewLaunch: () => void;
}

const ACCENT = '#818cf8';
const ACCENT2 = '#22d3ee';

function qr(url: string, size = 150): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=0&bgcolor=15-23-42&color=226-232-255&data=${encodeURIComponent(url)}`;
}

function timeAgo(ts: number): string {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export default function Dashboard({ onNewLaunch }: DashboardProps) {
  const [launches, setLaunches] = useState<LaunchRecord[]>(() => getLaunches());
  const [counts, setCounts] = useState<Record<string, number>>({});

  const refresh = useCallback(async () => {
    const list = getLaunches();
    setLaunches(list);
    const ids = list.map(l => l.siteId).filter(Boolean);
    if (ids.length) {
      const c = await fetchVisitStats(ids);
      setCounts(prev => ({ ...prev, ...c }));
    }
  }, []);

  useEffect(() => {
    void refresh();
    const t = setInterval(() => { void refresh(); }, 4000);
    return () => clearInterval(t);
  }, [refresh]);

  const totalVisits = useMemo(
    () => launches.reduce((sum, l) => sum + (counts[l.siteId] ?? 0), 0),
    [launches, counts],
  );

  return (
    <div style={S.wrap}>
      <style>{`@keyframes shipitPulse{0%{box-shadow:0 0 0 0 rgba(34,211,238,0.6)}70%{box-shadow:0 0 0 10px rgba(34,211,238,0)}100%{box-shadow:0 0 0 0 rgba(34,211,238,0)}}`}</style>
      <div style={S.headerRow}>
        <div>
          <h1 style={S.h1}>Launch Dashboard</h1>
          <p style={S.sub}>Every product you've shipped — live, with real-time visits.</p>
        </div>
        <button style={S.newBtn} onClick={onNewLaunch}>+ New launch</button>
      </div>

      <div style={S.stats}>
        <Stat label="Products launched" value={launches.length} accent={ACCENT} />
        <Stat label="Total live visits" value={totalVisits} accent={ACCENT2} live />
        <Stat label="Deployed on" value="EdgeOne" accent="#a78bfa" small />
      </div>

      {launches.length === 0 ? (
        <div style={S.empty}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🚀</div>
          <p style={{ margin: 0, fontWeight: 600 }}>No launches yet.</p>
          <p style={S.sub}>Describe a product idea in the studio and it appears here, live.</p>
          <button style={{ ...S.newBtn, marginTop: 18 }} onClick={onNewLaunch}>Launch your first product</button>
        </div>
      ) : (
        <div style={S.grid}>
          {launches.map(l => (
            <div key={l.url} style={S.card}>
              <div style={S.cardTop}>
                <span style={S.dot} />
                <span style={S.liveTag}>LIVE</span>
                <span style={S.time}>{timeAgo(l.createdAt)}</span>
              </div>
              <p style={S.cardTitle}>{l.title || 'Untitled product'}</p>
              <div style={S.metricRow}>
                <div>
                  <div style={S.metricNum}>{counts[l.siteId] ?? 0}</div>
                  <div style={S.metricLabel}>visits</div>
                </div>
                <img src={qr(l.url)} alt="QR" style={S.qr} />
              </div>
              <a href={l.url} target="_blank" rel="noreferrer" style={S.openBtn}>Open live site ↗</a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, accent, live, small }: { label: string; value: number | string; accent: string; live?: boolean; small?: boolean }) {
  return (
    <div style={S.statTile}>
      <div style={{ ...S.statValue, color: accent, fontSize: small ? 26 : 40 }}>
        {value}
        {live && <span style={S.pulse} />}
      </div>
      <div style={S.statLabel}>{label}</div>
    </div>
  );
}

const S: Record<string, CSSProperties> = {
  wrap: { height: '100%', overflowY: 'auto', padding: '28px 32px', boxSizing: 'border-box' },
  headerRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' },
  h1: { margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: '-0.02em', color: '#f1f5f9' },
  sub: { margin: '6px 0 0', color: '#94a3b8', fontSize: 14 },
  newBtn: { background: `linear-gradient(135deg, ${ACCENT}, ${ACCENT2})`, color: '#0b1120', border: 'none', borderRadius: 10, padding: '10px 16px', fontWeight: 700, cursor: 'pointer', fontSize: 14 },
  stats: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, margin: '24px 0 28px' },
  statTile: { background: 'rgba(148,163,184,0.06)', border: '1px solid rgba(148,163,184,0.15)', borderRadius: 14, padding: '18px 20px' },
  statValue: { fontWeight: 800, lineHeight: 1, display: 'flex', alignItems: 'center', gap: 8 },
  statLabel: { color: '#94a3b8', fontSize: 13, marginTop: 8 },
  pulse: { width: 9, height: 9, borderRadius: '50%', background: ACCENT2, boxShadow: `0 0 0 0 ${ACCENT2}`, animation: 'shipitPulse 1.6s infinite' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 },
  card: { background: 'rgba(148,163,184,0.06)', border: '1px solid rgba(148,163,184,0.16)', borderRadius: 16, padding: 18, display: 'flex', flexDirection: 'column', gap: 12 },
  cardTop: { display: 'flex', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: '50%', background: '#34d399' },
  liveTag: { color: '#34d399', fontSize: 11, fontWeight: 800, letterSpacing: '0.08em' },
  time: { marginLeft: 'auto', color: '#64748b', fontSize: 12 },
  cardTitle: { margin: 0, fontSize: 15, fontWeight: 600, color: '#e2e8f0', textTransform: 'capitalize', lineHeight: 1.35, minHeight: 40 },
  metricRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  metricNum: { fontSize: 34, fontWeight: 800, color: ACCENT2, lineHeight: 1 },
  metricLabel: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  qr: { width: 66, height: 66, borderRadius: 8, background: '#0f172a', padding: 4 },
  openBtn: { textAlign: 'center', background: 'rgba(129,140,248,0.15)', color: ACCENT, border: `1px solid rgba(129,140,248,0.4)`, borderRadius: 10, padding: '9px 0', fontWeight: 700, textDecoration: 'none', fontSize: 13 },
  empty: { textAlign: 'center', color: '#cbd5e1', padding: '64px 0', display: 'flex', flexDirection: 'column', alignItems: 'center' },
};
