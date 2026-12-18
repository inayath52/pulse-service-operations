import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  ChevronDown,
  DollarSign,
  Gauge,
  Layers3,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import {
  api,
  day,
  range,
  minusDays,
  compact,
  percent,
  money,
  number,
} from "./format.js";
import {
  MetricCard,
  Attention,
  QualityDetails,
} from "./components/Overview.jsx";
import { ReliabilityChart, CostChart } from "./components/Charts.jsx";
import ServiceTable from "./components/ServiceTable.jsx";

export default function App() {
  const [meta, setMeta] = useState(null);
  const [data, setData] = useState(null);
  const [filters, setFilters] = useState({
    service: "",
    q: "",
    start_date: "",
    end_date: "",
  });
  const [qualityOpen, setQualityOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const control = new AbortController();
    setError("");
    setLoading(true);
    api("/api/services", control.signal)
      .then((result) => {
        setMeta(result);
        setFilters((old) => ({
          ...old,
          start_date: result.start_date,
          end_date: result.end_date,
        }));
      })
      .catch((e) => {
        if (e.name !== "AbortError") {
          setError(e.message);
          setLoading(false);
        }
      });
    return () => control.abort();
  }, [retry]);

  useEffect(() => {
    if (!meta || !filters.start_date || !filters.end_date) return;
    const control = new AbortController();
    setLoading(true);
    setError("");
    const timer = setTimeout(
      () => {
        const params = new URLSearchParams({
          start_date: filters.start_date,
          end_date: filters.end_date,
        });
        if (filters.service) params.set("service", filters.service);
        if (filters.q.trim()) params.set("q", filters.q.trim());
        api("/api/dashboard?" + params, control.signal)
          .then((result) => {
            setData(result);
            setLoading(false);
          })
          .catch((e) => {
            if (e.name !== "AbortError") {
              setError(e.message);
              setLoading(false);
            }
          });
      },
      filters.q ? 160 : 0,
    );
    return () => {
      clearTimeout(timer);
      control.abort();
    };
  }, [meta, filters]);

  const update = (patch) => setFilters((old) => ({ ...old, ...patch }));
  const selectService = (service) => update({ service, q: "" });
  const reset = () =>
    meta &&
    setFilters({
      service: "",
      q: "",
      start_date: meta.start_date,
      end_date: meta.end_date,
    });
  const preset = (n) => {
    const start = minusDays(meta.end_date, n - 1);
    update({
      start_date: start < meta.start_date ? meta.start_date : start,
      end_date: meta.end_date,
    });
  };
  const activePreset = (n) =>
    meta &&
    filters.end_date === meta.end_date &&
    filters.start_date === minusDays(meta.end_date, n - 1);
  const summary = data?.summary;
  const isEmpty = data && data.services.length === 0;

  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <a className="brand" href="/" aria-label="Pulse home">
            <span className="brand-mark">
              <Activity size={23} strokeWidth={2.5} />
            </span>
            <strong>
              pulse<span>.</span>
            </strong>
          </a>
          <span className="header-separator" />
          <span className="header-section">Operations</span>
          <div className="header-right">
            <span className="source-pill">
              <span className="source-dot" />
              Historical dataset
            </span>
            {meta && (
              <span className="through-date">
                Data through {day(meta.end_date)} {meta.end_date.slice(0, 4)}
              </span>
            )}
          </div>
        </div>
      </header>
      <main className="dashboard">
        <div className="page-heading">
          <div>
            <h1>Operations overview</h1>
            <p>Reliability, traffic and spend across your services.</p>
          </div>
          {meta && (
            <div className="presets" aria-label="Reporting period">
              {[7, 14, 30].map((n) => (
                <button
                  key={n}
                  className={activePreset(n) ? "active" : ""}
                  aria-pressed={activePreset(n)}
                  onClick={() => preset(n)}
                >
                  {n} days
                </button>
              ))}
            </div>
          )}
        </div>
        {meta && (
          <section className="filter-bar" aria-label="Dashboard filters">
            <div className="filter-field service-filter">
              <label htmlFor="service">Service</label>
              <div className="select-wrap">
                <Layers3 size={16} />
                <select
                  id="service"
                  value={filters.service}
                  onChange={(e) => update({ service: e.target.value })}
                >
                  <option value="">All services</option>
                  {meta.services.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} />
              </div>
            </div>
            <div className="filter-field search-field">
              <label htmlFor="search">Search services</label>
              <div className="search-wrap">
                <Search size={16} />
                <input
                  id="search"
                  value={filters.q}
                  maxLength={100}
                  onChange={(e) => update({ q: e.target.value })}
                  placeholder="Find a service..."
                />
                {filters.q && (
                  <button
                    aria-label="Clear search"
                    onClick={() => update({ q: "" })}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            </div>
            <div className="filter-field date-field">
              <label htmlFor="from">From</label>
              <input
                id="from"
                type="date"
                min={meta.start_date}
                max={filters.end_date}
                value={filters.start_date}
                onChange={(e) => {
                  if (
                    e.target.value &&
                    e.target.value >= meta.start_date &&
                    e.target.value <= filters.end_date
                  )
                    update({ start_date: e.target.value });
                }}
              />
            </div>
            <div className="filter-field date-field">
              <label htmlFor="to">To</label>
              <input
                id="to"
                type="date"
                min={filters.start_date}
                max={meta.end_date}
                value={filters.end_date}
                onChange={(e) => {
                  if (
                    e.target.value &&
                    e.target.value <= meta.end_date &&
                    e.target.value >= filters.start_date
                  )
                    update({ end_date: e.target.value });
                }}
              />
            </div>
            <button className="reset-button" onClick={reset}>
              <RefreshCw size={15} />
              Reset
            </button>
          </section>
        )}
        {error ? (
          <section className="state-card" role="alert">
            <AlertCircle size={28} />
            <h2>Couldn't load the dashboard</h2>
            <p>{error}</p>
            <button
              className="primary-button"
              onClick={() => setRetry((n) => n + 1)}
            >
              Try again
            </button>
          </section>
        ) : !data ? (
          <section className="state-card" role="status">
            <div className="spinner" />
            <h2>Loading operations data</h2>
            <p>Preparing service metrics and trends.</p>
          </section>
        ) : (
          <div
            className={"dashboard-content" + (loading ? " loading" : "")}
            aria-busy={loading}
          >
            <div className="selection-line">
              <span>
                <span className="selection-dot" />
                {data.services.length}{" "}
                {data.services.length === 1 ? "service" : "services"} ·{" "}
                {range(data.start_date, data.end_date)}{" "}
                {data.end_date.slice(0, 4)}
              </span>
              {loading ? (
                <span role="status">Updating…</span>
              ) : (
                <span className="selection-coverage">
                  {data.coverage.observed_service_days}/
                  {data.coverage.expected_service_days} service-days
                  {data.coverage.missing_service_days > 0 && (
                    <span className="coverage-note">
                      {" "}
                      · {data.coverage.missing_service_days} missing
                    </span>
                  )}
                </span>
              )}
            </div>
            {isEmpty ? (
              <section className="state-card">
                <Search size={28} />
                <h2>No matching services</h2>
                <p>Change your search or service filter to see results.</p>
                <button className="primary-button" onClick={reset}>
                  Reset filters
                </button>
              </section>
            ) : (
              <>
                <div className="metrics">
                  <MetricCard
                    icon={Activity}
                    color="blue"
                    title="Total requests"
                    value={
                      summary.observations
                        ? compact.format(summary.requests)
                        : "—"
                    }
                    detail={
                      number(summary.requests) + " requests in selected period"
                    }
                  />
                  <MetricCard
                    icon={Gauge}
                    color="violet"
                    title="Error rate"
                    value={percent(summary.error_rate)}
                    detail={
                      number(summary.errors) +
                      " failed requests · traffic-weighted"
                    }
                  />
                  <MetricCard
                    icon={DollarSign}
                    color="teal"
                    title="Total observed cost"
                    value={money(summary.cost_usd)}
                    detail={
                      summary.cost_observations === summary.observations
                        ? "USD · selected period"
                        : summary.cost_observations +
                          " of " +
                          summary.observations +
                          " observations with valid cost"
                    }
                  />
                </div>
                <Attention
                  insights={data.insights}
                  comparisonAvailable={data.comparison_available}
                  hasComparableService={data.services.some(
                    (s) =>
                      s.comparison?.error_rate_change_pp != null ||
                      s.comparison?.latency_change_ms != null,
                  )}
                  selectService={selectService}
                  selected={filters.service}
                />
                <div className="charts">
                  <ReliabilityChart data={data} selected={filters.service} />
                  <CostChart services={data.services} />
                </div>
                <ServiceTable data={data} selectService={selectService} />
                <QualityDetails
                  quality={meta.quality}
                  coverage={data.coverage}
                  summary={summary}
                  open={qualityOpen}
                  toggle={() => setQualityOpen((o) => !o)}
                />
              </>
            )}
          </div>
        )}
        <footer className="footer">
          <span>Historical data · UTC dates · USD</span>
        </footer>
      </main>
    </>
  );
}
