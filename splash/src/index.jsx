import React from "react";
import { AbsoluteFill, Composition, Img, interpolate, registerRoot, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

const NAVY = "#0d1f42", MINT = "#c3efdc", INK = "#ffffff", FLAP = "#182f58";
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Una paleta que pasa letras hasta quedarse en la suya. */
function Flap({ letter, delay }) {
  const frame = useCurrentFrame();
  const step = frame - delay;
  const flips = 5;
  const shown = step >= flips * 2 ? letter : step < 0 ? "" : LETTERS[(LETTERS.indexOf(letter) - flips + Math.floor(step / 2) + 26) % 26];
  const squash = step >= 0 && step < flips * 2 ? (step % 2 ? 0.55 : 1) : 1;
  return (
    <div style={{ width: 56, height: 84, borderRadius: 8, background: FLAP, position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <span style={{ color: INK, fontSize: 56, fontWeight: 800, transform: `scaleY(${squash})` }}>{shown}</span>
      <div style={{ position: "absolute", left: 0, right: 0, top: 41, height: 2, background: NAVY }} />
    </div>
  );
}

const Word = ({ text, delay }) => (
  <div style={{ display: "flex", gap: 6 }}>{[...text].map((letter, i) => <Flap key={i} letter={letter} delay={delay + i} />)}</div>
);

function Splash() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const icon = spring({ frame, fps, config: { damping: 14 } });
  const line = interpolate(frame, [20, 32], [0, 420], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: NAVY, alignItems: "center", justifyContent: "center", gap: 28, fontFamily: "system-ui, sans-serif" }}>
      <Img src={staticFile("icon-512.png")} style={{ width: 208, height: 208, borderRadius: 44, transform: `scale(${icon})` }} />
      <Word text="RAILBOARD" delay={4} />
      <Word text="DEPARTURES" delay={10} />
      <div style={{ width: line, height: 8, borderRadius: 4, background: MINT }} />
    </AbsoluteFill>
  );
}

registerRoot(() => <Composition id="Splash" component={Splash} durationInFrames={34} fps={24} width={720} height={720} />);
