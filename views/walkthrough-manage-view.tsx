// VIEW: staff list and editor for walkthrough guides.
import Link from "next/link";
import type { WalkthroughManagementData } from "@/controllers/walkthrough-manage";
import { AppHeader } from "./app-header";
import { DeleteWalkthroughForm, WalkthroughEditor } from "./walkthrough-editor";

export function WalkthroughManageView({
  viewer,
  scopeLabel,
  editing,
  creating,
  guide,
  services,
  categories,
  departments,
  guides,
  notice,
}: WalkthroughManagementData) {
  return (
    <div className="page-shell">
      <AppHeader name={viewer.name} role={viewer.role} current="/walkthrough" />
      <main className="page-main">
        <Link href={editing ? "/walkthrough/manage" : "/walkthrough"} className="text-sm font-semibold text-primary underline underline-offset-4">
          ← {editing ? "Manage walkthroughs" : "All walkthroughs"}
        </Link>
        <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
          {editing ? (creating ? "Add a walkthrough" : "Edit walkthrough") : "Manage walkthroughs"}
        </h1>
        <p className="page-lead">
          {scopeLabel
            ? `You can change guides for ${scopeLabel}.`
            : "You can change guides for every department."}
        </p>
        {notice && (
          <p className="mt-4 rounded-xl bg-danger-surface px-4 py-3 text-sm text-danger" role="alert">
            {notice}
          </p>
        )}

        {editing ? (
          <>
            <WalkthroughEditor
              key={guide?.slug ?? "new"}
              guide={guide}
              services={services}
              categories={categories}
              departments={departments}
              creating={creating}
            />
            {guide && <DeleteWalkthroughForm slug={guide.slug} />}
          </>
        ) : (
          <>
            <Link className="btn btn-primary mt-6" href="/walkthrough/manage?add=1">
              Add a walkthrough
            </Link>
            {guides.length === 0 ? (
              <p className="panel mt-6 p-8 text-secondary">No walkthroughs in your department yet. Add one for a published service.</p>
            ) : (
              <ul className="panel mt-6 divide-y divide-line-item px-5">
                {guides.map((item) => (
                  <li key={item.slug} className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div>
                      <Link href={`/walkthrough/manage?edit=${item.slug}`} className="font-semibold text-primary underline underline-offset-4">
                        {item.serviceName}
                      </Link>
                      <p className="text-sm text-secondary">
                        {item.stepCount} {item.stepCount === 1 ? "step" : "steps"} · {item.department}
                      </p>
                    </div>
                    <Link href={`/walkthrough/${item.slug}`} className="text-sm font-semibold text-secondary">
                      Preview
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>
    </div>
  );
}
