import { useEffect, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, Legend } from 'recharts';
import { api, money, fmtHour } from '../api';
import { Alert } from '../components/Common';

const COLORS = ['#2E6F5E', '#B9823F', '#B83A32', '#3C5A8A', '#7A5C8E'];

export default function Dashboard() {
  const [s, setS] = useState(null); const [error, setError] = useState('');
  useEffect(() => { api('/admin/stats').then(setS).catch(e => setError(e.message)); }, []);
  if (error) return <Alert>{error}</Alert>;
  if (!s) return <p className="empty" role="status">Loading dashboard…</p>;
  const t = s.totals;
  const kpis = [['Revenue', money(t.revenue)], ['Confirmed bookings', t.confirmed], ['Cancelled', t.cancelled], ['Members', t.users], ['Active studios', t.studios]];
  return (
    <>
      <h1>Dashboard</h1>
      <div className="kpis">{kpis.map(([l, v]) => <div className="card kpi" key={l}><div className="kpi-v">{v}</div><div className="muted">{l}</div></div>)}</div>

      <section className="card chart" aria-labelledby="c1">
        <h2 id="c1">Bookings per day (last 2 weeks and next week)</h2>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={s.bookingsPerDay} margin={{ left: -10 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" tickFormatter={d => d.slice(5)} /><YAxis allowDecimals={false} /><Tooltip />
            <Line type="monotone" dataKey="bookings" stroke="#2E6F5E" strokeWidth={2} dot={false} name="Bookings" /></LineChart>
        </ResponsiveContainer>
      </section>

      <div className="two">
        <section className="card chart" aria-labelledby="c2">
          <h2 id="c2">Revenue by studio</h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={s.revenueByStudio} layout="vertical" margin={{ left: 30 }}><CartesianGrid strokeDasharray="3 3" /><XAxis type="number" /><YAxis type="category" dataKey="studio" width={110} /><Tooltip formatter={v => money(v)} />
              <Bar dataKey="revenue" fill="#B9823F" name="Revenue" /></BarChart>
          </ResponsiveContainer>
        </section>
        <section className="card chart" aria-labelledby="c3">
          <h2 id="c3">Bookings by category</h2>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart><Pie data={s.bookingsByCategory} dataKey="bookings" nameKey="category" outerRadius={90} label>{s.bookingsByCategory.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Legend /><Tooltip /></PieChart>
          </ResponsiveContainer>
        </section>
      </div>

      <section className="card chart" aria-labelledby="c4">
        <h2 id="c4">Busiest hours</h2>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={s.peakHours} margin={{ left: -10 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="hour" tickFormatter={fmtHour} /><YAxis allowDecimals={false} /><Tooltip labelFormatter={fmtHour} />
            <Bar dataKey="bookings" fill="#3C5A8A" name="Bookings" /></BarChart>
        </ResponsiveContainer>
      </section>
    </>
  );
}
