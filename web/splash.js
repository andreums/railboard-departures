// Pantalla de arranque (la animación sale de splash/, con Remotion). Una vez por sesión, se salta tocando
// y no aparece si se prefiere menos movimiento. La app carga debajo mientras tanto.
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    if (sessionStorage.getItem("rb:splash")) return;
    sessionStorage.setItem("rb:splash", "1");
  } catch { return; }
  const box = document.createElement("div"), image = new Image();
  const end = () => box.remove();
  box.id = "splash";
  box.setAttribute("aria-hidden", "true");
  image.alt = "";
  image.addEventListener("load", () => setTimeout(end, 1800)); // dura 1,4 s
  image.addEventListener("error", end);
  image.src = "/splash.webp";
  box.addEventListener("click", end);
  setTimeout(end, 4000); // pase lo que pase, se quita
  box.append(image);
  document.body.prepend(box);
})();
