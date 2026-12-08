"use client";

import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DateTimeField } from "@/components/ui/date-time-field";
import { CycleCard, type CycleAction } from "@/features/admin/cycle-card";
import { CycleEditor } from "@/features/admin/cycle-editor";
import { CycleSlots } from "@/features/admin/cycle-slots";
import { Tabs, tabId, tabPanelId } from "@/components/ui/tabs";
import { api, ApiError, type AdminCycle, type AdminProduct, type CycleStatus } from "@/lib/api/client";
import { cycleStageHelp, cycleStatusLabels, isDeliveryOverdue, storefrontCycleId } from "@/lib/cycle-status";
import { fromDateAndTime, toDateOnly } from "@/lib/datetime-local";

type Dialog = { kind: "close-now" | "cancel" | "delete" | "reopen" | "fulfill"; cycle: AdminCycle };

const dialogCopy: Record<Dialog["kind"], { title: string; body: string; confirm: string }> = {
  "close-now": { title: "¿Cerrar los pedidos ahora?", body: "Los clientes dejarán de poder pedir en este ciclo. Los pedidos ya hechos se mantienen.", confirm: "Cerrar pedidos" },
  cancel: { title: "¿Cancelar este ciclo?", body: "Saldrá de la tienda y no se puede reactivar. Si tiene pedidos confirmados, primero hay que entregarlos o cancelarlos.", confirm: "Cancelar ciclo" },
  delete: { title: "¿Eliminar este ciclo?", body: "Se borra por completo. Solo es posible porque no tiene pedidos.", confirm: "Eliminar" },
  reopen: { title: "Reabrir pedidos", body: "Elige hasta cuándo se podrá pedir. Debe ser una fecha futura y anterior a la entrega.", confirm: "Reabrir pedidos" },
  fulfill: { title: "¿Marcar el ciclo como entregado?", body: "Pasa al historial. Hazlo cuando hayas entregado todos los pedidos.", confirm: "Marcar como entregado" },
};

type GroupKey = "current" | "upcoming" | "drafts" | "history";

type Group = {
  key: GroupKey;
  title: string;
  hint: string;
  statuses: CycleStatus[];
  emptyTitle: string;
  emptyHint: string;
};

const groups: Group[] = [
  {
    key: "current",
    title: "En curso",
    hint: "Recibiendo pedidos o pendientes de entrega.",
    statuses: ["open", "closed"],
    emptyTitle: "No hay ciclos en curso",
    emptyHint: "Aquí aparece el ciclo cuando abre pedidos y se queda hasta que lo marcas como entregado.",
  },
  {
    key: "upcoming",
    title: "Próximos",
    hint: "Publicados; se abren solos en su fecha.",
    statuses: ["scheduled"],
    emptyTitle: "No hay ciclos programados",
    emptyHint: "Publica un borrador para que la tienda anuncie el próximo menú.",
  },
  {
    key: "drafts",
    title: "Borradores",
    hint: "Solo los ves tú.",
    statuses: ["draft"],
    emptyTitle: "No hay borradores",
    emptyHint: "Crea un ciclo o repite uno anterior para preparar el siguiente.",
  },
  {
    key: "history",
    title: "Historial",
    hint: "Entregados y cancelados.",
    statuses: ["fulfilled", "cancelled"],
    emptyTitle: "El historial está vacío",
    emptyHint: "Los ciclos entregados y cancelados se guardan aquí.",
  },
];

/** The tab a cycle lives in for a given status. */
function groupOfStatus(status: CycleStatus): GroupKey {
  return groups.find((group) => group.statuses.includes(status))?.key ?? "current";
}

export function CycleManager() {
  const [cycles, setCycles] = useState<AdminCycle[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [editor, setEditor] = useState<{ record: AdminCycle | null } | null>(null);
  const [slotsFor, setSlotsFor] = useState<AdminCycle | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [dialogError, setDialogError] = useState("");
  const [reopen, setReopen] = useState({ date: "", time: "20:00" });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({});
  /** `null` until the admin picks a tab: the first group that has cycles is shown meanwhile. */
  const [tab, setTab] = useState<GroupKey | null>(null);

  const fetchAll = () => Promise.all([api.adminCycles(), api.adminProducts()]);
  function apply([cycleData, productData]: Awaited<ReturnType<typeof fetchAll>>) {
    setCycles(cycleData.cycles);
    setProducts(productData.products.filter((item) => item.isActive));
  }

  async function reload() {
    try { apply(await fetchAll()); setLoadError(""); }
    catch { setLoadError("No pudimos cargar los ciclos."); }
  }

  useEffect(() => {
    let active = true;
    fetchAll()
      .then((data) => { if (active) apply(data); })
      .catch(() => { if (active) setLoadError("No pudimos cargar los ciclos."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
    // Initial load only; later refreshes go through `reload()` from event handlers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Runs a mutation for one cycle, reporting failures inside that cycle's card.
   * `goTo` is the tab the cycle ends up in, so the view follows it instead of
   * leaving the admin looking at a list it just disappeared from.
   */
  async function run(cycle: AdminCycle, task: () => Promise<unknown>, goTo?: GroupKey) {
    setBusyId(cycle.id);
    setCardErrors((current) => ({ ...current, [cycle.id]: "" }));
    try {
      await task();
      await reload();
      if (goTo) setTab(goTo);
      return true;
    } catch (reason) {
      const message = reason instanceof ApiError ? reason.message : "No pudimos completar la acción.";
      setCardErrors((current) => ({ ...current, [cycle.id]: message }));
      return message;
    } finally { setBusyId(null); }
  }

  function onAction(cycle: AdminCycle, action: CycleAction) {
    switch (action) {
      case "edit": setEditor({ record: cycle }); break;
      case "slots": setSlotsFor(cycle); break;
      case "publish": void run(cycle, () => api.updateCycle(cycle.id, { status: "scheduled" }), groupOfStatus("scheduled")); break;
      case "open-now": void run(cycle, () => api.updateCycle(cycle.id, { status: "open", opensAt: new Date().toISOString() }), groupOfStatus("open")); break;
      case "to-draft": void run(cycle, () => api.updateCycle(cycle.id, { status: "draft" }), groupOfStatus("draft")); break;
      case "repeat": void run(cycle, () => api.duplicateCycle(cycle.id), groupOfStatus("draft")); break;
      case "reopen":
        setReopen({ date: toDateOnly(new Date()), time: "20:00" });
        setDialogError("");
        setDialog({ kind: "reopen", cycle });
        break;
      default:
        setDialogError("");
        setDialog({ kind: action, cycle });
    }
  }

  async function confirmDialog() {
    if (!dialog) return;
    const { kind, cycle } = dialog;
    let task: () => Promise<unknown>;
    let goTo: GroupKey | undefined;
    if (kind === "close-now") {
      task = () => api.updateCycle(cycle.id, { status: "closed" });
    } else if (kind === "cancel") {
      task = () => api.updateCycle(cycle.id, { status: "cancelled" });
      goTo = groupOfStatus("cancelled");
    } else if (kind === "fulfill") {
      task = () => api.updateCycle(cycle.id, { status: "fulfilled" });
      goTo = groupOfStatus("fulfilled");
    } else if (kind === "delete") {
      task = () => api.deleteCycle(cycle.id);
    } else {
      const closesAt = fromDateAndTime(reopen.date, reopen.time);
      if (!closesAt) { setDialogError("Elige la nueva fecha y hora de cierre."); return; }
      task = () => api.updateCycle(cycle.id, { status: "open", closesAt });
      goTo = groupOfStatus("open");
    }
    const result = await run(cycle, task, goTo);
    if (result === true) setDialog(null);
    else setDialogError(result);
  }

  const storefrontId = storefrontCycleId(cycles);
  const byGroup = groups.map((group) => ({
    group,
    items: cycles.filter((cycle) => group.statuses.includes(cycle.status)),
  }));
  const activeKey = tab ?? byGroup.find((entry) => entry.items.length > 0)?.group.key ?? "current";
  const active = byGroup.find((entry) => entry.group.key === activeKey) ?? byGroup[0]!;

  return (
    <main className="admin-dashboard admin-list-page">
      <div className="admin-heading">
        <div><p className="section-kicker">Publicación</p><h1>Ciclos de venta</h1><p>Cada ciclo abre pedidos unos días y entrega en una ventana dividida en franjas.</p></div>
        <button type="button" onClick={() => setEditor({ record: null })}><Plus size={16} /> Crear ciclo</button>
      </div>

      <details className="cycle-help">
        <summary>Cómo funcionan los estados</summary>
        <table>
          <thead><tr><th>Estado</th><th>Qué ven los clientes</th><th>Cómo avanza</th></tr></thead>
          <tbody>{cycleStageHelp.map((row) => <tr key={row.status}><th>{cycleStatusLabels[row.status]}</th><td>{row.customer}</td><td>{row.next}</td></tr>)}</tbody>
        </table>
        <p>La tienda muestra un solo ciclo: el que está abierto o, si no hay, el próximo programado.</p>
      </details>

      {loadError && <p className="form-error" role="alert">{loadError}</p>}
      {loading ? <div className="admin-skeleton">Cargando…</div>
        : cycles.length === 0 ? <div className="admin-panel admin-empty-state"><strong>Aún no hay ciclos</strong><span>Crea el primero para publicar el menú.</span></div>
        : (
          <div className="cycle-tabs">
            <Tabs
              label="Ciclos por etapa"
              idPrefix="cycles"
              value={activeKey}
              onChange={setTab}
              tabs={byGroup.map(({ group, items }) => ({
                value: group.key,
                label: group.title,
                count: items.length,
                attention: items.some((cycle) => isDeliveryOverdue(cycle)),
              }))}
            />
            <div
              className="cycle-group"
              role="tabpanel"
              id={tabPanelId("cycles", activeKey)}
              aria-labelledby={tabId("cycles", activeKey)}
            >
              <p className="cycle-group-hint">{active.group.hint}</p>
              {active.items.length === 0 ? (
                <div className="admin-panel admin-empty-state">
                  <strong>{active.group.emptyTitle}</strong>
                  <span>{active.group.emptyHint}</span>
                </div>
              ) : (
                <div className="cycle-group-list">
                  {active.items.map((cycle) => (
                    <CycleCard
                      key={cycle.id}
                      cycle={cycle}
                      inStorefront={cycle.id === storefrontId}
                      busy={busyId === cycle.id}
                      error={cardErrors[cycle.id]}
                      onAction={(action) => onAction(cycle, action)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

      {slotsFor && <CycleSlots cycle={slotsFor} onClose={() => setSlotsFor(null)} />}

      {editor && (
        <CycleEditor
          key={editor.record?.id ?? "new"}
          record={editor.record}
          products={products}
          onClose={() => setEditor(null)}
          onSaved={(status) => {
            setEditor(null);
            setTab(groupOfStatus(status));
            void reload();
          }}
        />
      )}

      {dialog && (
        <ConfirmDialog
          title={dialogCopy[dialog.kind].title}
          body={<p><strong>{dialog.cycle.name}.</strong> {dialogCopy[dialog.kind].body}</p>}
          confirmLabel={dialogCopy[dialog.kind].confirm}
          busy={busyId === dialog.cycle.id}
          error={dialogError}
          onConfirm={() => void confirmDialog()}
          onCancel={() => setDialog(null)}
        >
          {dialog.kind === "reopen" && (
            <DateTimeField
              legend="Nuevo cierre de pedidos"
              date={reopen.date}
              time={reopen.time}
              minDate={toDateOnly(new Date())}
              maxDate={toDateOnly(dialog.cycle.fulfillmentStartsAt)}
              onDateChange={(date) => setReopen((current) => ({ ...current, date }))}
              onTimeChange={(time) => setReopen((current) => ({ ...current, time }))}
            />
          )}
        </ConfirmDialog>
      )}
    </main>
  );
}
