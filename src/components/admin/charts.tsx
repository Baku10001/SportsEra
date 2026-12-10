"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const tooltipStyle = {
  background: "#101116",
  border: "1px solid rgba(255,255,255,.12)",
  borderRadius: 10,
  color: "#fff",
  fontSize: 11,
  fontFamily: "var(--font-sans)",
  padding: "8px 12px",
};

export function ParticipationChart({
  data,
}: {
  data: Array<{ name: string; entries: number; accent: string }>;
}) {
  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 20, bottom: 4, left: 8 }}
          barCategoryGap={10}
        >
          <CartesianGrid horizontal={false} stroke="#10111608" />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fontSize: 10, fill: "#92929B", fontFamily: "var(--font-mono)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={110}
            tick={{ fontSize: 10, fill: "#101116", fontWeight: 700 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            cursor={{ fill: "rgba(16,17,22,.04)" }}
            formatter={(value) => [`${value} entries`, ""]}
          />
          <Bar dataKey="entries" radius={[0, 4, 4, 0]} maxBarSize={18}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.accent} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MatchStatusChart({
  data,
}: {
  data: Array<{ name: string; value: number; color: string }>;
}) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative h-[190px] w-[190px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={58}
              outerRadius={85}
              paddingAngle={3}
              stroke="none"
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="numeric text-2xl font-bold text-ink">{total}</span>
          <span className="text-[0.52rem] font-extrabold uppercase tracking-[0.14em] text-muted">
            Matches
          </span>
        </div>
      </div>
      <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-1">
        {data.map((item) => (
          <div key={item.name} className="flex items-center justify-between gap-3 rounded-lg bg-paper px-3 py-2">
            <span className="flex items-center gap-2 text-[0.62rem] font-bold text-ink/70">
              <span className="size-2 rounded-full" style={{ background: item.color }} />
              {item.name}
            </span>
            <span className="numeric text-xs font-bold text-ink">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ActivityChart({
  data,
}: {
  data: Array<{ day: string; completed: number; scheduled: number }>;
}) {
  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -22 }}>
          <defs>
            <linearGradient id="completed-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8B5CF6" stopOpacity={0.28} />
              <stop offset="100%" stopColor="#8B5CF6" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="scheduled-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F47727" stopOpacity={0.16} />
              <stop offset="100%" stopColor="#F47727" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#10111608" />
          <XAxis
            dataKey="day"
            tick={{ fontSize: 10, fill: "#92929B", fontFamily: "var(--font-mono)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 10, fill: "#92929B", fontFamily: "var(--font-mono)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Area
            type="monotone"
            dataKey="completed"
            name="Completed"
            stroke="#8B5CF6"
            strokeWidth={2}
            fill="url(#completed-fill)"
          />
          <Area
            type="monotone"
            dataKey="scheduled"
            name="Scheduled"
            stroke="#F47727"
            strokeWidth={2}
            fill="url(#scheduled-fill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
