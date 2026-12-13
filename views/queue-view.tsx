import Link from "next/link";
import type { loadQueue, QueueData } from "@/controllers/queue";
import { AppHeader } from "./app-header";
import { QueueControl, QueueRefresh } from "./queue-controls";

type Token = QueueData["tokens"][number];
const clock = (date: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", timeStyle: "short" }).format(date);
const labels = { WAITING: "Waiting", CALLED: "Called", IN_SERVICE: "In service", COMPLETED: "Completed", CANCELLED: "Cancelled" };

function TokenDetails({ token, citizen, first, history }: { token: Token; citizen: boolean; first?: boolean; history?: boolean }) {
  const { id, stage, events, wait } = token;
  const last = events.at(-1)!;
  const control = { token: id, version: last.id };
  const ended = stage === "COMPLETED" || stage === "CANCELLED";
  return <article className="py-5">
    <p className="text-sm text-secondary">{citizen ? token.office : <span data-person-name>{token.name}</span>}</p>
    <h3 className={citizen ? "text-3xl font-bold tracking-tight text-heading" : "text-lg font-bold text-heading"}>Token {id}</h3>
    {history && <p className="text-sm text-secondary">{token.date} · {token.office}</p>}
    <div aria-live="polite" className="mt-2">
      <p className="font-semibold text-primary">{stage === "CALLED" ? `Go to desk ${token.desk}` : token.label}{stage === "IN_SERVICE" && ` · Desk ${token.desk}`}</p>
      {wait && <p className="mt-1 tabular-nums">{wait.ahead === 0 ? "Next in line" : `${wait.ahead} ahead in line`} · {wait.low === null ? "Estimating your wait" : `About ${wait.low}–${wait.high} min until called`}</p>}
      {ended && <p className="text-sm text-secondary">{Math.ceil((+last.at - +events[0].at) / 60000)} min total{token.service !== null && ` · ${token.service} min in service`}</p>}
    </div>
    <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold">Stage history</summary>
      <ol className="mt-2 space-y-1">{events.map((e,i) => <li key={e.id}><time className="mr-3 tabular-nums">{clock(e.at)}</time>
        {i > 0 && e.stage === "WAITING" ? (events[i-1].stage === "CANCELLED" ? "Checked in again" : "Returned to end of line") : labels[e.stage]}{e.desk && ` · Desk ${e.desk}`}</li>)}</ol>
    </details>
    <div className="mt-4 flex flex-wrap items-end gap-3">
      {!citizen && !history && <>
        {stage === "WAITING" && first && <QueueControl {...control} intent="call" field="Desk number" max={999} label="Call to desk" primary />}
        {stage === "CALLED" && <>
          <QueueControl {...control} intent="start" label="Start service" primary />
          <QueueControl {...control} intent="missed" label={token.canRequeue ? "Missed call · Return to end" : "Return to end after 1 min"} disabled={!token.canRequeue} />
        </>}
        {stage === "IN_SERVICE" && <QueueControl {...control} intent="finish" label="Mark completed" primary />}
        {!ended && <QueueControl {...control} intent="estimate" field="Expected service (min)" value={token.minutes} label="Save estimate" />}
      </>}
      {citizen && stage === "WAITING" && <QueueControl {...control} intent="cancel" label="Leave queue" />}
      {token.rejoin && citizen && <QueueControl intent="join" appointment={token.rejoin} label="Check in again" primary />}
      {(ended || !citizen) && <QueueControl {...control} intent="delete" label={citizen ? "Delete history" : "Delete token"} />}
    </div>
  </article>;
}

export function CitizenQueue({ queue, compact = false }: { queue: QueueData; compact?: boolean }) {
  if (compact && !queue.visits.length && !queue.tokens.length) return null;
  return <section className="panel my-5 px-5 py-3 sm:px-6">
    {compact && <><QueueRefresh /><h2 className="mt-2 text-xl font-bold">Your office queue</h2></>}
    {queue.visits.map(v => <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
      <p><strong>{v.office}</strong><br /><span className="text-sm text-secondary">Today’s appointment · {v.slot}</span></p>
      <QueueControl intent="join" appointment={v.id} label="I’m at the office" primary />
    </div>)}
    <div className="divide-y divide-line-item">{queue.tokens.map(t => <TokenDetails key={t.id} token={t} citizen history={queue.history} />)}</div>
    {!queue.visits.length && !queue.tokens.length && <p className="py-3 text-secondary">{queue.history ? "Your token history will appear here after check-in." : "Check-in opens here on the day of your confirmed appointment."}</p>}
  </section>;
}

export function QueueView({ viewer, queue, selectedOffice }: Awaited<ReturnType<typeof loadQueue>>) {
  const arrivals = queue.visits.filter(v => v.officeId === selectedOffice?.id);
  return <div className="page-shell"><AppHeader {...viewer} current="/appointments" />
    <main className="page-main">
      <Link href="/appointments" className="text-primary underline">Office visits</Link>
      <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{queue.history ? "Queue history" : "Today’s office queue"}</h1>
      <nav aria-label="Queue views" className="my-5 flex gap-4 text-sm font-semibold text-primary">
        <Link aria-current={!queue.history ? "page" : undefined} className={!queue.history ? "underline" : ""} href="/appointments/queue">Today</Link>
        <Link aria-current={queue.history ? "page" : undefined} className={queue.history ? "underline" : ""} href="/appointments/queue?history=1">History</Link>
      </nav>
      {!queue.history && <QueueRefresh />}
      {queue.citizen ? <CitizenQueue queue={queue} /> : <>
        {queue.offices.length > 1 && <form className="mb-5 flex flex-wrap items-end gap-3" action="/appointments/queue">
          <label className="field-label max-w-full">Office<select name="office" className="field-input max-w-full" defaultValue={selectedOffice?.id}>
            {queue.offices.map(o => <option value={o.id} key={o.id}>{o.name}</option>)}</select></label>
          <button className="btn btn-secondary btn-sm">Show queue</button>
        </form>}
        {queue.admin && arrivals.length > 0 && <details className="panel mb-5 p-5"><summary className="cursor-pointer font-semibold">Check in a citizen</summary>
          {arrivals.map(v => <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3">
            <p><span data-person-name>{v.name}</span> · {v.office} · {v.slot}</p><QueueControl intent="join" appointment={v.id} label="Check in" />
          </div>)}</details>}
        {queue.offices.filter(o => o.id === selectedOffice?.id).map(o => {
          const rows = queue.tokens.filter(t => t.officeId === o.id);
          const first = rows.find(t => t.stage === "WAITING");
          return <section key={o.id} className="panel mb-5 px-5 py-5 sm:px-6">
            <h2 className="text-xl font-bold">{o.name}</h2>
            <p className="mt-1 text-sm text-secondary">{rows.filter(t => t.stage === "WAITING").length} waiting · {o.typical ? `Typical service: ${o.typical} min` : "Set a starting service time to estimate waits."}</p>
            <details className="my-3 text-sm"><summary className="cursor-pointer font-semibold">Office estimate settings</summary><div className="mt-3">
              <QueueControl intent="default" office={o.id} value={o.minutes} field="Starting minutes per citizen" label="Save starting time" /></div></details>
            <div className="divide-y divide-line-item">{rows.map(t => <TokenDetails key={t.id} token={t} citizen={false} first={first?.id === t.id} />)}</div>
            {!rows.length && <p className="mt-4 text-secondary">No one has checked in here today.</p>}
          </section>;
        })}
        {queue.history && <div className="panel divide-y divide-line-item px-5">{queue.tokens.map(t => <TokenDetails key={t.id} token={t} citizen={false} history />)}</div>}
        {!queue.offices.length && !queue.tokens.length && <p className="text-secondary">{queue.history ? "No queue history yet." : "No offices are available for your department."}</p>}
      </>}
    </main>
  </div>;
}

