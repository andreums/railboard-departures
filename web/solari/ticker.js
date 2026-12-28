// Derivado de destinoteca (https://github.com/oierlauzi/destinoteca).
// Copyright (c) 2026 Oier Lauzirika Zarrabeitia and contributors.
// Licencia MIT; ver web/solari/LICENSE.

// De src/lib/player/ticker.ts.





/** Driven by requestAnimationFrame; stops asking for frames while nobody listens. */
export class FrameTicker                   {
                   listeners = new Set                       ();
          handle                    ;

  subscribe(fn                       )             {
    this.listeners.add(fn);
    this.schedule();
    return () => {
      this.listeners.delete(fn);
      if (this.listeners.size === 0 && this.handle !== undefined) {
        cancelAnimationFrame(this.handle);
        this.handle = undefined;
      }
    };
  }

          schedule()       {
    if (this.handle !== undefined || this.listeners.size === 0) return;
    this.handle = requestAnimationFrame((now) => {
      this.handle = undefined;
      for (const fn of [...this.listeners]) fn(now);
      this.schedule();
    });
  }
}

/** Advanced by hand. For tests. */
export class ManualTicker                   {
                   listeners = new Set                       ();
          at = 0;

  subscribe(fn                       )             {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  advance(ms        )       {
    this.at += ms;
    for (const fn of [...this.listeners]) fn(this.at);
  }
}
