import Image from "next/image";
import type { CatalogCycle } from "@/lib/api/client";
import { shortTime, weekdayDayMonth } from "@/lib/order-status";

/** One half of the card: a label, the day and the time. */
type Fact = { label: string; day: string; time: string };

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The two things a customer needs before choosing: until when to order and when it arrives. */
function cycleFacts(cycle: CatalogCycle | null): Fact[] {
  if (!cycle) {
    return [{ label: "Próximo menú", day: "Pronto publicaremos la fecha", time: "Vuelve en unos días" }];
  }
  const ordering: Fact = cycle.isOpen
    ? {
      label: "Pedidos abiertos",
      day: `Hasta el ${weekdayDayMonth(cycle.closesAt)}`,
      time: shortTime.format(new Date(cycle.closesAt)),
    }
    : {
      label: "Pedidos por abrir",
      day: `Desde el ${weekdayDayMonth(cycle.opensAt)}`,
      time: shortTime.format(new Date(cycle.opensAt)),
    };
  const arrival: Fact = {
    label: "Recibe tu pedido",
    day: capitalize(weekdayDayMonth(cycle.fulfillmentStartsAt)),
    time: `${shortTime.format(new Date(cycle.fulfillmentStartsAt))} a ${shortTime.format(new Date(cycle.fulfillmentEndsAt))}`,
  };
  return [ordering, arrival];
}

/** A short band above the menu: the brand line, the salad drawing and the two dates of the cycle. */
export function Hero({ cycle }: { cycle: CatalogCycle | null }) {
  const facts = cycleFacts(cycle);
  const status = !cycle ? "is-idle" : cycle.isOpen ? "is-open" : "is-upcoming";
  return (
    <section className="hero" id="inicio">
      <div className="hero-copy">
        <h1>Comidita, nomás.</h1>
        <p>Comida fresca, hecha bajo pedido en Ibarra.</p>
        <div className="hero-art" aria-hidden="true">
          <Image src="/brand/hero-salad.svg" alt="" width={640} height={440} unoptimized priority />
        </div>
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
