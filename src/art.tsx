import React from 'react';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
export function ScanArt() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 190 160">
      <Defs>
        <LinearGradient id="card" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop stopColor="#FFFFFF" />
          <Stop offset="1" stopColor="#BFDBFE" />
        </LinearGradient>
      </Defs>
      {[64, 81, 99].map((r) => (
        <Circle key={r} cx={111} cy={80} r={r} stroke="#A0D4FF" strokeOpacity={0.24} fill="transparent" />
      ))}
      <G rotation={-12} origin="104,80">
        <Rect x={44} y={49} width={120} height={80} rx={14} fill="#153B9E" opacity={0.32} />
        <Rect
          x={44}
          y={41}
          width={120}
          height={80}
          rx={14}
          fill="url(#card)"
          stroke="#fff"
          strokeWidth={1.4}
        />
        {[0, 5, 9, 15, 22, 25, 29, 36, 42, 47, 50, 56, 62, 69, 72, 79, 83, 88].map((x, i) => (
          <Rect key={x} x={59 + x} y={57} width={[3, 1.4, 4, 2, 1, 2][i % 6]} height={36} fill="#123A8C" />
        ))}
        <Path d="M60 103h30 M96 103h14 M116 103h29" stroke="#80A2DD" strokeWidth={4} strokeLinecap="round" />
        <Path
          d="M33 49V36Q33 30 39 30H54 M154 30H169Q175 30 175 36V49 M33 113V126Q33 132 39 132H54 M154 132H169Q175 132 175 126V113"
          stroke="#fff"
          strokeWidth={3.5}
          fill="none"
          strokeLinecap="round"
        />
      </G>
      <Line
        x1={32}
        x2={178}
        y1={81}
        y2={81}
        stroke="#06DFE8"
        opacity={0.32}
        strokeWidth={9}
        strokeLinecap="round"
      />
      <Line x1={32} x2={178} y1={81} y2={81} stroke="#67FFF0" strokeWidth={3} strokeLinecap="round" />
    </Svg>
  );
}
export function Background() {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id="blue" x1="0%" y1="80%" x2="100%" y2="20%">
          <Stop stopColor="#184ED9" />
          <Stop offset="1" stopColor="#317BFF" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#blue)" />
    </Svg>
  );
}
