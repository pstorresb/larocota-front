import type { CatalogCycle } from "@/lib/api/client";
import { shortTime, weekdayLongDate } from "@/lib/order-status";

/** One stub of the ticket: a label, the day and the time. */
type Fact = { label: string; day: string; time: string };

/** The two things a customer needs before choosing: until when to order and when it arrives. */
function cycleFacts(cycle: CatalogCycle | null): Fact[] {
  if (!cycle) {
    return [{ label: "Próximo menú", day: "Pronto publicaremos la fecha", time: "Vuelve en unos días." }];
  }
  const ordering: Fact = cycle.isOpen
    ? {
      label: "Pedidos abiertos hasta",
      day: weekdayLongDate.format(new Date(cycle.closesAt)),
      time: `a las ${shortTime.format(new Date(cycle.closesAt))}`,
    }
    : {
      label: "Pedidos abren el",
      day: weekdayLongDate.format(new Date(cycle.opensAt)),
      time: `a las ${shortTime.format(new Date(cycle.opensAt))}`,
    };
  const arrival: Fact = {
    label: "Lo recibes el",
    day: weekdayLongDate.format(new Date(cycle.fulfillmentStartsAt)),
    time: `de ${shortTime.format(new Date(cycle.fulfillmentStartsAt))} a ${shortTime.format(new Date(cycle.fulfillmentEndsAt))}`,
  };
  return [ordering, arrival];
}

/** A short band above the menu: the brand line and the two dates of the current cycle. */
export function Hero({ cycle }: { cycle: CatalogCycle | null }) {
  const facts = cycleFacts(cycle);
  const status = !cycle ? "is-idle" : cycle.isOpen ? "is-open" : "is-upcoming";
  return (
    <section className="hero" id="inicio">
      <div className="hero-copy">
        <h1>Comidita, nomás.</h1>
        <p>Comida fresca hecha bajo pedido en Ibarra.</p>
      </div>
      <dl className={`hero-facts ${status}`}>
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt>{fact.label}</dt>
            <dd>
              <strong>{fact.day}</strong>
              <span>{fact.time}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
