import { Activity, BarChart3 } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { day, percent, money, compact } from "../format.js";

function ChartTip({ active, payload, label, kind }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <strong>{kind === "date" ? day(label) : label}</strong>
      {payload.map((item) => (
        <div className="tooltip-row" key={item.dataKey}>
          <span>
            <i style={{ background: item.color || item.fill }} />
            {item.name}
          </span>
          <b>{kind === "date" ? percent(item.value) : money(item.value)}</b>
        </div>
      ))}
    </div>
  );
}
export function ReliabilityChart({ data, selected }) {
  const name = selected || "Selected services";
  return (
    <section className="chart-card">
      <div className="chart-heading">
        <div>
          <h2>Error rate over time</h2>
          <p>Daily failed requests as a share of traffic</p>
        </div>
        <span className="chart-icon">
          <Activity size={19} />
        </span>
      </div>
      <div className="chart-legend">
        <span>
          <i className="legend-dot primary" />
          {name}
        </span>
        {data.focus_service && (
          <span>
            <i className="legend-dot amber" />
            {data.focus_service}
          </span>
        )}
      </div>
      <div className="line-chart" aria-label="Daily error-rate line chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data.daily}
            margin={{ top: 9, right: 12, left: -12, bottom: 2 }}
          >
            <CartesianGrid
              stroke="#e8edf3"
              vertical={false}
              strokeDasharray="3 4"
            />
            <XAxis
              dataKey="date"
              interval="preserveStartEnd"
              tickFormatter={day}
              tick={{ fontSize: 11, fill: "#64748b" }}
              axisLine={false}
              tickLine={false}
              minTickGap={23}
              dy={9}
            />
            <YAxis
              tickFormatter={(v) => v.toFixed(1) + "%"}
              tick={{ fontSize: 11, fill: "#64748b" }}
              axisLine={false}
              tickLine={false}
              width={48}
              domain={[0, "auto"]}
            />
            <Tooltip
              content={<ChartTip kind="date" />}
              cursor={{ stroke: "#a9b7c8", strokeDasharray: "4 4" }}
            />
            <Line
              dataKey="error_rate"
              name={name}
              type="linear"
              stroke="#1769de"
              strokeWidth={2.6}
              dot={data.daily.length === 1 ? { r: 4 } : false}
              activeDot={{ r: 5 }}
              connectNulls={false}
              isAnimationActive={false}
            />
            {data.focus_service && (
              <Line
                dataKey="focus_error_rate"
                name={data.focus_service}
                type="linear"
                stroke="#db861d"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
export function CostChart({ services }) {
  const costs = [...services]
    .filter((s) => s.cost_usd != null)
    .sort((a, b) => b.cost_usd - a.cost_usd);
  return (
    <section className="chart-card cost-card">
      <div className="chart-heading">
        <div>
          <h2>Cost by service</h2>
          <p>Sum of available USD costs</p>
        </div>
        <span className="chart-icon">
          <BarChart3 size={19} />
        </span>
      </div>
      {costs.length ? (
        <div className="cost-chart" aria-label="Service cost bar chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={costs}
              layout="vertical"
              margin={{ top: 5, right: 13, bottom: 0, left: 4 }}
              barCategoryGap="28%"
            >
              <CartesianGrid
                horizontal={false}
                stroke="#edf0f5"
                strokeDasharray="3 4"
              />
              <XAxis
                type="number"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: "#64748b" }}
                tickFormatter={(v) => "$" + compact.format(v)}
                minTickGap={15}
              />
              <YAxis
                type="category"
                dataKey="service"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: "#475569" }}
                width={94}
              />
              <Tooltip
                content={<ChartTip kind="service" />}
                cursor={{ fill: "#f3f6fb" }}
              />
              <Bar
                dataKey="cost_usd"
                name="Cost"
                fill="#4b85df"
                radius={[0, 5, 5, 0]}
                maxBarSize={19}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="chart-empty">
          No valid cost measurements in this selection.
        </div>
      )}
    </section>
  );
}
