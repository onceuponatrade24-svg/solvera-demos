export type SolverinMood = "happy" | "curious" | "focused" | "excited" | "celebrate";
type Props = { mood: SolverinMood; walking: boolean; pointing: "left" | "right" | "none"; speaking?: boolean };

/** Original three-piece Solvera logo is the entire body. Only the cartoon limbs and expression move. */
export function SolverinSprite({ mood, walking, pointing, speaking }: Props) {
  const delight = mood === "excited" || mood === "celebrate";
  const look = pointing === "left" ? -2 : pointing === "right" ? 2 : 0;
  return <svg className={"sv-live-sprite sv-mood-"+mood+(walking?" sv-walking":"")+(speaking?" sv-talking":"")} viewBox="0 0 180 188" aria-hidden="true" fill="none">
    <defs>
      <linearGradient id="svlive-limb" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffb800"/><stop offset="1" stopColor="#ff6a00"/></linearGradient>
      <linearGradient id="svlive-glove" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fffaf0"/><stop offset="1" stopColor="#e8cda7"/></linearGradient>
    </defs>
    <ellipse className="sv-live-shadow" cx="90" cy="177" rx="55" ry="6" fill="#000" opacity=".4"/>
    <g className="sv-live-body" strokeLinecap="round" strokeLinejoin="round">
      <g className="sv-leg sv-leg-left">
        <path d="M62 116c-3 20-9 33-7 47" stroke="#6a2d08" strokeWidth="11"/>
        <path d="M62 116c-3 20-9 33-7 47" stroke="url(#svlive-limb)" strokeWidth="7.5"/>
        <path d="M55 156c-5 2-11 5-18 7-5 2-7 6-7 10 6 5 23 5 34 2 3-5 3-11-1-15Z" fill="url(#svlive-limb)" stroke="#502d16" strokeWidth="2.4"/>
        <path d="M31 171c9 4 22 4 33 0v4c-10 3-27 3-34-2Z" fill="#fff4dd" stroke="#502d16" strokeWidth="1.2"/>
        <path d="M44 163l9 3m-4-6 9 3" stroke="#fff4dd" strokeWidth="1.7"/>
      </g>
      <g className="sv-leg sv-leg-right">
        <path d="M113 116c4 19 12 32 13 47" stroke="#6a2d08" strokeWidth="11"/>
        <path d="M113 116c4 19 12 32 13 47" stroke="url(#svlive-limb)" strokeWidth="7.5"/>
        <path d="M126 156c5 2 11 5 18 7 5 2 7 6 7 10-6 5-23 5-34 2-3-5-3-11 1-15Z" fill="url(#svlive-limb)" stroke="#502d16" strokeWidth="2.4"/>
        <path d="M150 171c-9 4-22 4-33 0v4c10 3 27 3 34-2Z" fill="#fff4dd" stroke="#502d16" strokeWidth="1.2"/>
        <path d="M135 163l-9 3m4-6-9 3" stroke="#fff4dd" strokeWidth="1.7"/>
      </g>
      <g className={"sv-arm sv-arm-left"+(pointing==="left"?" sv-point-arm":"")}>
        {pointing==="left" ? <>
          <path d="M42 91C31 95 20 89 12 77" stroke="#6a2d08" strokeWidth="11"/><path d="M42 91C31 95 20 89 12 77" stroke="url(#svlive-limb)" strokeWidth="7.5"/>
          <path d="M15 81c-5 0-10-3-10-8l-2-4c-2-3 1-6 4-3l8 5 3-3c5-2 9 3 7 8l-4 5Z" fill="url(#svlive-glove)" stroke="#502d16" strokeWidth="2.2"/>
        </> : <>
          <path d="M41 91C30 99 21 104 16 92L12 80" stroke="#6a2d08" strokeWidth="11"/><path d="M41 91C30 99 21 104 16 92L12 80" stroke="url(#svlive-limb)" strokeWidth="7.5"/>
          <path d="M12 82c-6-2-9-7-9-12 0-3 3-5 6-3l2 2-1-9c-.4-4 4-5 6-1l3 10h4c5 0 7 3 6 7l-2 5c-2 3-8 4-12 2Z" fill="url(#svlive-glove)" stroke="#502d16" strokeWidth="2.2"/>
          <path d="M19 72l6 1m-8 4 7 1" stroke="#bc8756" strokeWidth="1.5"/>
        </>}
      </g>
      <g className={"sv-arm sv-arm-right"+(pointing==="right"?" sv-point-arm":"")}>
        {pointing==="right" ? <>
          <path d="M136 90c11 3 24-5 31-16" stroke="#6a2d08" strokeWidth="11"/><path d="M136 90c11 3 24-5 31-16" stroke="url(#svlive-limb)" strokeWidth="7.5"/>
          <path d="M163 79c5 1 10-3 10-7l4-5c2-3-1-6-4-3l-8 5-3-3c-5-2-9 3-7 8l4 5Z" fill="url(#svlive-glove)" stroke="#502d16" strokeWidth="2.2"/>
        </> : <>
          <path d="M136 86C147 94 158 82 160 66L162 52" stroke="#6a2d08" strokeWidth="11"/><path d="M136 86C147 94 158 82 160 66L162 52" stroke="url(#svlive-limb)" strokeWidth="7.5"/>
          <path d="M158 53c-5-5-7-10-6-16l2-7c1-3 5-3 5 1l-1 8 6-13c1-3 5-2 5 1l-4 13 7-8c3-3 6 0 4 3l-7 11c4-1 8 2 5 6l-6 6c-3 3-8 2-10-5Z" fill="url(#svlive-glove)" stroke="#502d16" strokeWidth="2.2"/>
          <path d="M158 42l7 4m-2-8 5 4" stroke="#bc8756" strokeWidth="1.5"/>
        </>}
      </g>
      <image href="/brand/symbol.png" x="20" y="6" width="140" height="140"/>
      <g className="sv-live-face">
        <path d={mood==="curious"?"M72 59q5-8 12-5m12 4q6-3 12 3":mood==="focused"?"M72 61l12 3m12 0 12-5":"M73 61q5-5 11-2m12 0q6-3 11 2"} stroke="#fff4dd" strokeWidth="2.8"/>
        {mood==="celebrate" ? <g stroke="#fff4dd" strokeWidth="4"><path d="M73 78q7-12 14 0m6 0q7-12 14 0"/></g> : <g className="sv-live-eyes">
          <ellipse cx="80.5" cy="75.5" rx="7" ry={mood==="curious"?12.5:11.3} fill="#fffaf0" stroke="#402518" strokeWidth="2"/>
          <ellipse cx="99.5" cy="75.5" rx="7" ry={mood==="curious"?12.5:11.3} fill="#fffaf0" stroke="#402518" strokeWidth="2"/>
          <ellipse cx={82+look} cy="77.2" rx="3" ry="5.3" fill="#271b15"/>
          <ellipse cx={101+look} cy="77.2" rx="3" ry="5.3" fill="#271b15"/>
          <circle cx={83+look} cy="74" r="1.1" fill="#fff"/><circle cx={102+look} cy="74" r="1.1" fill="#fff"/>
        </g>}
        <g className="sv-mouth">
          {delight ? <path d="M79 90q11 5 22 0-10 17-22 0Z" fill="#fff4dd" stroke="#382015" strokeWidth="2"/> : mood==="curious" ? <ellipse cx="90" cy="94" rx="5" ry="4.3" fill="#fff4dd" stroke="#382015" strokeWidth="2"/> : <><path d="M81 91q9 9 19 0" stroke="#382015" strokeWidth="5.8"/><path d="M81 91q9 9 19 0" stroke="#fff4dd" strokeWidth="3"/></>}
        </g>
      </g>
      {delight && <g className="sv-sparkles" stroke="#ffb800" strokeWidth="2.2"><path d="M37 20v12m-6-6h12M140 14v12m-6-6h12M153 118v10m-5-5h10"/></g>}
    </g>
  </svg>;
}
