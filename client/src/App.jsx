import { useState, useEffect, useCallback } from 'react';
import { request } from './api.js';
import { formatDate, slotLabel, slots, localDate } from './dates.js';
import ReadingForm from './ReadingForm.jsx';
import Chart from './Chart.jsx';

const STORAGE = 'sweety-session';
const periods = [
  ['daily', 'Daily'],
  ['mtd', 'Month-to-date'],
  ['monthly', 'Previous month'],
];

function getToken() {
  try {
    return sessionStorage.getItem(STORAGE) || '';
  } catch {
    return '';
  }
}

function storeToken(value) {
  try {
    if (value) sessionStorage.setItem(STORAGE, value);
    else sessionStorage.removeItem(STORAGE);
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

function Logo() {
  return (
    <div className="brand">
      <div className="brand-mark" aria-hidden="true">
        ✳
      </div>
      <div>
        <strong>
          sweety<span>.</span>
        </strong>
        <small>GLUCOSE JOURNAL</small>
      </div>
    </div>
  );
}

function Auth({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [fields, setFields] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const field = (key) => ({
    value: fields[key],
    onChange: (e) => setFields((f) => ({ ...f, [key]: e.target.value })),
  });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      onAuth(await request(`/auth/${mode}`, { method: 'POST', body: fields }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-hero">
        <Logo />
        <div>
          <span className="eyebrow pale">YOUR PERSONAL JOURNAL</span>
          <h1>
            Make room
            <br />
            for a healthier
            <br />
            routine<span>.</span>
          </h1>
          <p>
            Record your glucose readings, keep track of your daily routine and
            see your own data over time.
          </p>
          <div className="hero-panel">
            <span>01 / DAILY JOURNAL</span>
            <div className="hero-dots">
              <i />
              <i />
              <i />
              <i />
            </div>
            <p>Four simple check-in moments. One clear view.</p>
          </div>
        </div>
        <small>PRIVATE BY DESIGN · PERSONAL RECORD KEEPING</small>
      </section>

      <section className="auth-main">
        <div className="auth-box">
          <div className="mobile-logo">
            <Logo />
          </div>
          <span className="eyebrow">WELCOME TO SWEETY</span>
          <h2>{mode === 'login' ? 'Welcome back.' : 'Create your journal.'}</h2>
          <p>
            {mode === 'login'
              ? 'Sign in to view and manage your readings.'
              : 'Set up a private account to start recording readings.'}
          </p>

          <form onSubmit={submit}>
            {mode === 'register' && (
              <>
                <label htmlFor="auth-name">Your name</label>
                <input
                  id="auth-name"
                  autoComplete="name"
                  required
                  {...field('name')}
                />
              </>
            )}

            <label htmlFor="auth-email">Email address</label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              {...field('email')}
            />

            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
              required
              placeholder={
                mode === 'register' ? 'At least 8 characters' : 'Your password'
              }
              {...field('password')}
            />

            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}

            <button className="primary full" disabled={busy}>
              {busy
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Log in'
                  : 'Create account'}{' '}
              <span>→</span>
            </button>
          </form>

          <p>
            {mode === 'login' ? 'New here?' : 'Already have an account?'}{' '}
            <button
              className="text-button"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError('');
              }}
            >
              {mode === 'login' ? 'Create an account' : 'Log in'}
            </button>
          </p>

          <div className="demo-hint">
            <strong>Demo account</strong>
            <span>For local seeded sample data: demo@sweety.example</span>
            <span>Password: SweetyDemo123!</span>
          </div>
        </div>
      </section>
    </main>
  );
}

function Stats({ report }) {
  const items = [
    ['Highest', '↑', report?.stats.highest],
    ['Lowest', '↓', report?.stats.lowest],
    ['Average', '≈', report?.stats.average],
    ['Readings', '≡', report?.stats.count],
  ];

  return (
    <div className="stats-grid">
      {items.map(([label, icon, value]) => (
        <article className="stat" key={label}>
          <div>
            <span>{label}</span>
            <i aria-hidden="true">{icon}</i>
          </div>
          <strong>
            {value === null || value === undefined
              ? '—'
              : label === 'Average'
                ? value.toFixed(1)
                : value}
          </strong>
          <small>{label === 'Readings' ? 'recorded entries' : 'mg/dl'}</small>
        </article>
      ))}
    </div>
  );
}

function ReadingTable({ readings, onEdit, onDelete, showDate = false }) {
  if (!readings.length) {
    return (
      <div className="empty">
        <span aria-hidden="true">○</span>
        <h3>No readings yet</h3>
        <p>Log a glucose reading to see it here.</p>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {showDate && <th>Date</th>}
            <th>Time slot</th>
            <th>Glucose</th>
            <th className="actions-head">Actions</th>
          </tr>
        </thead>
        <tbody>
          {readings.map((r) => (
            <tr key={r.id}>
              {showDate && <td className="date-cell">{formatDate(r.date)}</td>}
              <td>
                <span className="slot-dot" />
                {slotLabel(r.slot)}
              </td>
              <td className="value-cell">
                <strong>{r.value}</strong> <small>mg/dl</small>
              </td>
              <td className="row-actions">
                <button
                  className="icon-btn"
                  aria-label={`Edit ${slotLabel(r.slot)} reading on ${r.date}`}
                  onClick={() => onEdit(r)}
                >
                  Edit
                </button>
                <button
                  className="icon-btn delete"
                  aria-label={`Delete ${slotLabel(r.slot)} reading on ${r.date}`}
                  onClick={() => onDelete(r)}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Dashboard({ user, token, onLogout, today }) {
  const [date, setDate] = useState(today);
  const [period, setPeriod] = useState('daily');
  const [report, setReport] = useState(null);
  const [history, setHistory] = useState(null);
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [editing, setEditing] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  const call = useCallback(
    async (path, options = {}) => {
      try {
        return await request(path, { ...options, token });
      } catch (err) {
        if (err.status === 401) onLogout();
        throw err;
      }
    },
    [token, onLogout]
  );

  useEffect(() => {
    setLoading(true);
    setError('');
    let active = true;
    call(`/reports/${period}?date=${date}`)
      .then((result) => {
        if (active) setReport(result);
      })
      .catch((err) => {
        if (active) {
          setError(err.message);
          setReport(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [date, period, refresh, call]);

  useEffect(() => {
    let active = true;
    call(`/readings?page=${page}&limit=10`)
      .then((result) => {
        if (active) {
          setHistory(result);
          if (page > 1 && !result.readings.length) setPage(page - 1);
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [page, refresh, call]);

  function changeDate(value) {
    if (!value) return;
    if (value > today) {
      setError('Date cannot be in the future.');
      return;
    }
    setDate(value);
    setEditing(null);
    setFormError('');
  }

  async function save(entry, id) {
    setBusy(true);
    setFormError('');
    setNotice('');
    try {
      await call(id ? `/readings/${id}` : '/readings', {
        method: id ? 'PUT' : 'POST',
        body: entry,
      });
      setDate(entry.date);
      setPeriod('daily');
      setPage(1);
      setEditing(null);
      setRefresh((n) => n + 1);
      setNotice(id ? 'Reading updated.' : 'Reading added.');
      return true;
    } catch (err) {
      setFormError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setBusy(true);
    setError('');
    try {
      await call(`/readings/${pendingDelete.id}`, { method: 'DELETE' });
      if (editing?.id === pendingDelete.id) setEditing(null);
      setRefresh((n) => n + 1);
      setNotice('Reading deleted.');
      setPendingDelete(null);
    } catch (err) {
      setError(err.message);
      setPendingDelete(null);
    } finally {
      setBusy(false);
    }
  }

  function edit(reading) {
    setEditing(reading);
    setFormError('');
    document
      .getElementById('entry-date')
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  const selectedRange =
    report &&
    `${formatDate(report.range.start)}${
      report.range.start !== report.range.end
        ? ` – ${formatDate(report.range.end)}`
        : ''
    }`;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-inner">
          <Logo />
          <span className="header-center">YOUR PERSONAL HEALTH JOURNAL</span>
          <div className="account">
            <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
            <div>
              <strong>{user.name}</strong>
              <small>Personal account</small>
            </div>
            <button className="logout" onClick={onLogout}>
              Log out ↗
            </button>
          </div>
        </div>
      </header>

      <main className="page">
        <section className="intro">
          <div>
            <span className="eyebrow">YOUR JOURNAL / OVERVIEW</span>
            <h1>
              Hello, {user.name.split(' ')[0]}
              <span>.</span>
            </h1>
            <p>A little progress, one reading at a time.</p>
          </div>
          <div className="date-control">
            <label htmlFor="report-date">SELECT REPORT DATE</label>
            <input
              id="report-date"
              type="date"
              value={date}
              max={today}
              onChange={(e) => changeDate(e.target.value)}
            />
            <button className="text-button" onClick={() => changeDate(today)}>
              Today
            </button>
          </div>
        </section>

        {notice && (
          <p className="notice" role="status">
            {notice}
            <button aria-label="Dismiss message" onClick={() => setNotice('')}>
              ×
            </button>
          </p>
        )}
        {error && (
          <p className="error global-error" role="alert">
            {error}
          </p>
        )}

        <div className="dashboard-grid">
          <section className="overview-card">
            <div className="section-title">
              <div>
                <span className="eyebrow">YOUR READINGS</span>
                <h2>Glucose overview</h2>
              </div>
              <span className="status-pill">
                <i /> Personal data
              </span>
            </div>

            <div className="tabs" aria-label="Report period">
              {periods.map(([key, label]) => (
                <button
                  key={key}
                  aria-pressed={period === key}
                  className={period === key ? 'active' : ''}
                  onClick={() => setPeriod(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="range">
              <span>
                {loading
                  ? 'Loading report…'
                  : selectedRange || 'Report unavailable'}
              </span>
              {report && !loading && (
                <small>
                  {report.stats.count}{' '}
                  {report.stats.count === 1 ? 'reading' : 'readings'}
                </small>
              )}
            </div>

            <Stats report={loading ? null : report} />

            {!loading && report && period === 'daily' && (
              <div className="day-progress">
                <div>
                  <span>Daily entries</span>
                  <strong>{report.stats.count} / 4</strong>
                </div>
                <div className="progress-bars">
                  {slots.map(([id, label]) => (
                    <span
                      key={id}
                      className={
                        report.readings.some((r) => r.slot === id)
                          ? 'filled'
                          : ''
                      }
                      title={label}
                    />
                  ))}
                </div>
              </div>
            )}

            {!loading && report && report.stats.count === 0 && (
              <div className="empty compact">
                <span aria-hidden="true">○</span>
                <h3>No readings for this period</h3>
                <p>Select another date or add a new reading.</p>
              </div>
            )}

            {!loading && report && period !== 'daily' && (
              <Chart report={report} />
            )}
          </section>

          <aside>
            <ReadingForm
              selectedDate={date}
              today={today}
              editing={editing}
              busy={busy}
              serverError={formError}
              onSave={save}
              onCancel={() => {
                setEditing(null);
                setFormError('');
              }}
            />
            <div className="tip">
              <span>✳</span>
              <div>
                <strong>Four check-in moments</strong>
                <p>
                  One reading per time slot per day. Your data is for personal
                  record keeping, not medical guidance.
                </p>
              </div>
            </div>
          </aside>
        </div>

        {period === 'daily' && report && !loading && (
          <section className="table-card">
            <div className="section-title">
              <div>
                <span className="eyebrow">SELECTED DAY</span>
                <h2>Daily readings</h2>
              </div>
              <span className="muted">{formatDate(date)}</span>
            </div>
            <ReadingTable
              readings={report.readings}
              onEdit={edit}
              onDelete={setPendingDelete}
            />
          </section>
        )}

        <section className="table-card history">
          <div className="section-title">
            <div>
              <span className="eyebrow">YOUR RECORDS</span>
              <h2>Reading history</h2>
            </div>
            <span className="muted">{history?.total ?? '…'} total entries</span>
          </div>
          {history ? (
            <>
              <ReadingTable
                readings={history.readings}
                showDate
                onEdit={edit}
                onDelete={setPendingDelete}
              />
              {history.totalPages > 1 && (
                <div className="pagination">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    ← Previous
                  </button>
                  <span>
                    Page {page} of {history.totalPages}
                  </span>
                  <button
                    disabled={page >= history.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="muted">Loading history…</p>
          )}
        </section>

        <footer>
          <Logo />
          <p>
            Sweety is a personal journal. It does not diagnose, treat or
            recommend medical action.
          </p>
          <span>DEMO · V1.0</span>
        </footer>
      </main>

      {pendingDelete && (
        <div className="modal-backdrop">
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-title"
          >
            <h2 id="delete-title">Delete this reading?</h2>
            <p>
              {slotLabel(pendingDelete.slot)} on{' '}
              {formatDate(pendingDelete.date)} · {pendingDelete.value} mg/dl.
              This cannot be undone.
            </p>
            <div>
              <button
                className="subtle"
                disabled={busy}
                onClick={() => setPendingDelete(null)}
              >
                Cancel
              </button>
              <button
                className="danger"
                disabled={busy}
                onClick={confirmDelete}
              >
                {busy ? 'Deleting…' : 'Delete reading'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [token, setToken] = useState(getToken);
  const [user, setUser] = useState(null);
  const [today, setToday] = useState(localDate);
  const [checking, setChecking] = useState(!!token);

  const logout = useCallback(() => {
    setToken('');
    setUser(null);
    storeToken('');
    setChecking(false);
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    request('/auth/me', { token })
      .then((r) => {
        if (active) {
          setUser(r.user);
          setToday(r.today);
        }
      })
      .catch(() => {
        if (active) logout();
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [token, logout]);

  function onAuth(data) {
    storeToken(data.token);
    setToken(data.token);
    setChecking(true);
  }

  if (checking) {
    return (
      <main className="loading-screen">
        <Logo />
        <p>Loading your journal…</p>
      </main>
    );
  }

  return user ? (
    <Dashboard user={user} token={token} onLogout={logout} today={today} />
  ) : (
    <Auth onAuth={onAuth} />
  );
}
