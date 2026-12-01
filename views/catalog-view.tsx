import Link from "next/link";
import type { CatalogPage } from "@/controllers/catalog";
import { AppHeader } from "./app-header";
import { CatalogEditor } from "./catalog-editor";

export function CatalogView({ viewer, editing, entry, services, categories, departments }: CatalogPage) {
  return <div className="page-shell">
    <AppHeader name={viewer.name} role={viewer.role} current="/forms" />
    <main className="page-main">
      <Link className="text-sm text-primary underline" href={editing ? "/forms/manage" : "/forms"}>← {editing ? "Manage services" : "Application forms"}</Link>
      <h1 className="mt-4 text-3xl font-bold">{editing ? entry ? "Edit " + entry.name : "Add a service" : "Manage services and forms"}</h1>
      {editing ? <CatalogEditor key={entry?.slug ?? "new"} entry={entry} categories={categories} departments={departments} /> : <>
        <Link className="btn btn-primary my-5" href="/forms/manage?add=1">Add a service</Link>
        {!services.length && <p>Services you manage will appear here.</p>}
        <ul className="panel divide-y divide-line px-5">{services.map(service => <li key={service.slug}>
          <Link className="flex justify-between gap-4 py-4 font-semibold text-primary" href={"/forms/manage?edit=" + service.slug}>
            {service.name}<span aria-hidden="true">→</span>
          </Link>
        </li>)}</ul>
      </>}
    </main>
  </div>;
}
