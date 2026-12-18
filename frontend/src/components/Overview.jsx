import {
  Database,
  ChevronDown,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CircleHelp,
  CheckCircle2,
} from "lucide-react";
import { number, range, percent, pp, ms } from "../format.js";

export function MetricCard({ icon: Icon, color, title, value, detail }) {
  return (
    <article className="metric-card">
      <div className="metric-label">
        <span className={"metric-icon " + color}>
          <Icon size={19} strokeWidth={1.8} />
        </span>
        {title}
      </div>
      <div className="metric-value">{value}</div>
      <div className="metric-detail">{detail}</div>
    </article>
  );
}

export function QualityDetails({ quality, coverage, summary, open, toggle }) {
  const missing = coverage.missing_service_days;
  const rowIssues =
    quality.duplicates_removed +
    quality.conflicting_rows_quarantined +
    quality.invalid_rows;
  return (
    <section className="quality-panel">
      <button
        className="quality-toggle"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="quality-breakdown"
      >
        <span className="quality-title">
          <Database size={17} />
          <strong>Data quality</strong>
          <span className="quality-divider" />
          <span>
            {coverage.observed_service_days}/{coverage.expected_service_days}{" "}
            service-days available
          </span>
          {missing > 0 && (
            <span className="mini-warning">{missing} missing</span>
          )}
        </span>
        <span className="quality-expand">
          {open ? "Hide details" : "View details"}
          <ChevronDown className={open ? "rotated" : ""} size={16} />
        </span>
      </button>
      {open && (
        <div className="quality-content" id="quality-breakdown">
          <div>
            <h3>Source audit</h3>
            <p>
              {number(quality.source_rows)} rows received ·{" "}
              {number(quality.usable_rows)} usable · {rowIssues} removed or
              quarantined.
            </p>
            <ul>
              <li>{quality.duplicates_removed} exact duplicate removed.</li>
              <li>
                {quality.conflicting_rows_quarantined} conflicting service-name
                row quarantined; no guessed reassignment.
              </li>
              <li>
                {quality.missing_or_invalid_latency} missing/invalid latency
                values and {quality.missing_or_invalid_cost} missing/invalid
                cost values retained as unavailable.
              </li>
              {quality.invalid_rows > 0 && (
                <li>{quality.invalid_rows} invalid rows rejected.</li>
              )}
            </ul>
          </div>
          <div>
            <h3>Current selection</h3>
            <p>
              {coverage.observed_service_days} of{" "}
              {coverage.expected_service_days} expected service-days observed.
            </p>
            <p>
              {summary.latency_observations}/{summary.observations} observations
              have latency; {summary.cost_observations}/{summary.observations}{" "}
              have valid cost. Missing measurements are excluded, never replaced
              with zero.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

export function Attention({
  insights,
  comparisonAvailable,
  selectService,
  selected,
  hasComparableService,
}) {
  if (!comparisonAvailable)
    return (
      <section className="attention-neutral">
        <CircleHelp size={18} />
        <div>
          <strong>Weekly comparison unavailable</strong>
          <span>
            {" "}
            Select at least 14 days to compare adjacent seven-day windows.
          </span>
        </div>
      </section>
    );
  if (!hasComparableService)
    return (
      <section className="attention-neutral">
        <CircleHelp size={18} />
        <div>
          <strong>Insufficient observations for comparison</strong>
          <span>
            {" "}
            Each week needs at least five days with usable measurements.
          </span>
        </div>
      </section>
    );
  if (!insights.length)
    return (
      <section className="attention-neutral">
        <CheckCircle2 size={19} />
        <div>
          <strong>No significant deterioration detected</strong>
          <span>
            {" "}
            Compare the latest seven days with the preceding seven. This is a
            change signal, not an SLO check.
          </span>
        </div>
      </section>
    );
  return (
    <section
      className="attention-list"
      aria-label="Services requiring attention"
    >
      {insights.map(({ service, comparison: c, signals }) => (
        <div key={service} className="attention">
          <div className="attention-icon">
            <AlertTriangle size={22} strokeWidth={1.8} />
          </div>
          <div className="attention-copy">
            <div className="attention-heading">
              <span className="attention-kicker">Needs attention</span>
              <span className="attention-period">
                {range(c.recent_start, c.recent_end)} vs{" "}
                {range(c.previous_start, c.previous_end)}
              </span>
            </div>
            <h2>{service} is getting worse</h2>
            <div className="attention-evidence">
              {signals.includes("error_rate") && (
                <span>
                  Error rate <b>{percent(c.recent.error_rate)}</b>{" "}
                  <span className="evidence-muted">
                    vs {percent(c.previous.error_rate)}
                  </span>{" "}
                  <span className="delta bad">
                    <ArrowUpRight size={13} />
                    {pp(c.error_rate_change_pp)}
                  </span>
                </span>
              )}
              {signals.includes("latency") && (
                <span>
                  Mean daily p95 <b>{ms(c.recent.mean_daily_p95_ms)}</b>{" "}
                  <span className="evidence-muted">
                    vs {ms(c.previous.mean_daily_p95_ms)}
                  </span>
                </span>
              )}
            </div>
          </div>
          {selected !== service && (
            <button
              className="inspect-button"
              onClick={() => selectService(service)}
            >
              Investigate service <ArrowRight size={16} />
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
