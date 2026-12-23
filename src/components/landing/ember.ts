import { buildSlide } from "@/lib/deck/layouts";
import type { SlideSpec } from "@/lib/deck/spec";

/** The presentation shown on the landing page. Visora's AI made it from a seven-line outline; Ember is an invented brand. */
export const EMBER_VALUES = [120, 180, 260, 410];
export const EMBER_MONTHS = ["January", "February", "March", "April"];

export const orders = (values: number[]): SlideSpec => ({
  layout: "chart", title: "First Four Months of Orders", body: "Bags of coffee ordered each month since launch.",
  chart: { type: "column", labels: EMBER_MONTHS, series: [{ name: "Bags ordered", values }] },
});
const cover: SlideSpec = { layout: "title", title: "Introducing Ember", subtitle: "Small-batch coffee roasted to order", image: "/landing/beans.webp" };
const steps: SlideSpec = {
  layout: "process", title: "How It Works in Four Steps",
  items: [
    { title: "Choose", text: "Select your preferred roast and bean variety." }, { title: "Roast", text: "We roast your coffee in small batches for peak flavor." },
    { title: "Ship", text: "Freshly roasted coffee is shipped directly to your door." }, { title: "Brew", text: "Enjoy the freshest cup of coffee at home." },
  ],
};
export const EMBER = [steps, cover, orders(EMBER_VALUES)].map(buildSlide);
