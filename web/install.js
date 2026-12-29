/** «Instalar app»: el diálogo del navegador donde existe; en iPhone y iPad, cómo hacerlo a mano. */
import { icon } from "./icons.js";
import { t } from "./i18n.js";

let offer = null;
const waiting = new Set();
const installed = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const apple = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

// El navegador avisa una sola vez y puede que antes de pintar la portada: se guarda.
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); offer = e; waiting.forEach((paint) => paint()); });
addEventListener("appinstalled", () => { offer = null; waiting.forEach((paint) => paint()); });

export function installButton() {
  const box = document.createElement("div"), button = document.createElement("button"), help = document.createElement("p");
  box.className = "install";
  button.type = "button";
  button.className = "wide";
  button.append(icon("download"), t("Instalar la app"));
  help.className = "notice";
  help.hidden = true;
  help.setAttribute("role", "status");
  help.append(t("En Safari, pulsa"), " ", icon("share"), " ", t("Compartir y después «Añadir a pantalla de inicio»."));
  button.addEventListener("click", async () => {
    if (!offer) { help.hidden = !help.hidden; return; }
    const prompt = offer;
    offer = null; // solo se puede usar una vez
    await prompt.prompt();
    paint();
  });
  function paint() { box.hidden = installed() || !(offer || apple()); }
  waiting.clear(); // la portada anterior ya no está
  waiting.add(paint);
  box.append(button, help);
  paint();
  return box;
}
