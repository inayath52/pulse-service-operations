import { useMemo, useState } from "react";
import {
  ArrowDown,
  CalendarDays,
  ChevronsUpDown,
  CircleHelp,
  Server,
} from "lucide-react";
import { range, number, percent, pp, ms, money } from "../format.js";

export default function ServiceTable({ data, selectService }) {
  const [sort, setSort] = useState({ key: "attention", direction: "desc" });
  const columns = [
    ["service", "Service"],
    ["requests", "Requests"],
    ["error_rate", "Error rate"],
    ["change", "7-day change"],
    ["mean_daily_p95_ms", "Mean daily p95"],
    ["cost_usd", "Cost (USD)"],
    ["attention", "Signal"],
  ];
  const rows = useMemo(() => {
    if (sort.key === "attention" && sort.direction === "desc")
      return data.services;
    const value = (row) =>
      sort.key === "change"
        ? row.comparison?.error_rate_change_pp
        : row[sort.key];
    return [...data.services].sort((a, b) => {
      const av = value(a),
        bv = value(b);
      if (av == null) return bv == null ? 0 : 1;
      if (bv == null) return -1;
      const compare =
        typeof av === "string" ? av.localeCompare(bv) : Number(av) - Number(bv);
      return sort.direction === "asc" ? compare : -compare;
    });
  }, [data.services, sort]);
  function changeSort(key) {
    setSort((old) => ({
      key,
      direction: old.key === key && old.direction === "desc" ? "asc" : "desc",
    }));
  }
  const days = data.daily.length;
  return (
    <section className="table-card">
      <div className="table-heading">
        <div>
          <h2>
            Service breakdown{" "}
            <span className="count-badge">{data.services.length}</span>
          </h2>
          <p>
            Selected-period totals · 7-day change compares the final two weeks
          </p>
          <p className="mobile-scroll-hint">
            Swipe horizontally to see all metrics.
          </p>
        </div>
        <span className="table-period">
          <CalendarDays size={15} />
          {range(data.start_date, data.end_date)}
        </span>
      </div>
      <div
        className="table-scroll"
        tabIndex={0}
        aria-label="Scrollable service metrics"
      >
        <table>
          <thead>
            <tr>
              {columns.map(([key, label]) => (
                <th
                  key={key}
                  scope="col"
                  aria-sort={
                    sort.key === key
                      ? sort.direction === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  <button onClick={() => changeSort(key)}>
                    {label}
                    {sort.key === key ? (
                      <ArrowDown
                        className={sort.direction === "asc" ? "asc-arrow" : ""}
                        size={13}
                      />
                    ) : (
                      <ChevronsUpDown size={12} />
                    )}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const change = s.comparison?.error_rate_change_pp;
              const sufficient =
                change != null || s.comparison?.latency_change_ms != null;
              return (
                <tr
                  key={s.service}
                  className={s.attention ? "flagged-row" : ""}
                >
                  <td>
                    <button
                      className="service-link"
                      onClick={() => selectService(s.service)}
                    >
                      <span className="service-icon">
                        <Server size={15} />
                      </span>
                      <span>
                        <strong>{s.service}</strong>
                        <small>
                          {s.regions.join(", ") || "No observations"}
                          {s.observed_days < days && (
                            <span className="coverage-note">
                              {" "}
                              · {s.observed_days}/{days} days
                            </span>
                          )}
                        </small>
                      </span>
                    </button>
                  </td>
                  <td title={number(s.requests)}>{number(s.requests)}</td>
                  <td className={s.attention ? "rate-flagged" : ""}>
                    {percent(s.error_rate)}
                  </td>
                  <td>
                    <span
                      className={
                        change == null
                          ? "muted"
                          : change >= 0.2
                            ? "delta bad"
                            : change <= -0.2
                              ? "delta good"
                              : "delta flat"
                      }
                    >
                      {pp(change)}
                    </span>
                  </td>
                  <td>
                    {ms(s.mean_daily_p95_ms)}
                    {s.latency_observations < s.observations && (
                      <span
                        className="metric-note"
                        title={
                          s.latency_observations +
                          " of " +
                          s.observations +
                          " observations have latency"
                        }
                      >
                        *
                      </span>
                    )}
                  </td>
                  <td>
                    {money(s.cost_usd)}
                    {s.cost_observations < s.observations && (
                      <span
                        className="metric-note"
                        title={
                          s.cost_observations +
                          " of " +
                          s.observations +
                          " observations have costs"
                        }
                      >
                        *
                      </span>
                    )}
                  </td>
                  <td>
                    {s.attention ? (
                      <span className="signal attention-signal">
                        <span />
                        Worsening
                      </span>
                    ) : sufficient ? (
                      <span className="signal steady-signal">
                        <span />
                        No signal
                      </span>
                    ) : (
                      <span className="signal unknown-signal">
                        <span />
                        Insufficient data
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="table-footnote">
        <CircleHelp size={15} />
        <span>
          Signals: error rate rises ≥0.2 percentage points and ≥50%, or mean
          daily p95 rises ≥100 ms and ≥50%. * Incomplete metric coverage. No
          signal does not imply healthy.
        </span>
      </div>
    </section>
  );
}
