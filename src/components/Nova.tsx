import { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

export type NovaMood = 'happy' | 'sleepy' | 'cheer';

/**
 * Nova, Aysa's robot buddy (same drawing as the app icon).
 * happy: smiling · sleepy: eyes closed, for bedtime · cheer: big smile and sparkly eyes, for wins.
 */
export function Nova({ size = 96, mood = 'happy' }: { size?: number; mood?: NovaMood }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const g = (n: string) => `${n}${id}`;
  const u = (n: string) => `url(#${g(n)})`;
  return (
    <Svg width={size} height={size} viewBox="150 100 724 800" accessibilityRole="image" accessibilityLabel="Nova, your Aysa buddy">
      <Defs>
        <RadialGradient id={g('rh')} cx="35%" cy="25%" r="85%">
          <Stop offset="0" stopColor="#ffffff" />
          <Stop offset="0.6" stopColor="#e7ecf7" />
          <Stop offset="1" stopColor="#a9b4cf" />
        </RadialGradient>
        <LinearGradient id={g('scr')} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#26306b" />
          <Stop offset="1" stopColor="#0a0e2a" />
        </LinearGradient>
        <RadialGradient id={g('glow')} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#7dfcff" />
          <Stop offset="1" stopColor="#22c3ff" />
        </RadialGradient>
        <RadialGradient id={g('ant')} cx="35%" cy="30%" r="70%">
          <Stop offset="0" stopColor="#ffe59b" />
          <Stop offset="1" stopColor="#ff9d1c" />
        </RadialGradient>
        <RadialGradient id={g('cheek')} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#ff7b9c" stopOpacity="0.85" />
          <Stop offset="1" stopColor="#ff7b9c" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Ellipse cx="512" cy="878" rx="230" ry="22" fill="#000" opacity={0.12} />
      <Rect x="500" y="170" width="24" height="90" rx="12" fill="#a9b4cf" />
      <Circle cx="512" cy="160" r="46" fill={u('ant')} />
      <Circle cx="498" cy="146" r="12" fill="#fff" opacity={0.8} />
      <Rect x="190" y="460" width="70" height="160" rx="35" fill={u('rh')} />
      <Rect x="764" y="460" width="70" height="160" rx="35" fill={u('rh')} />
      <Rect x="232" y="250" width="560" height="600" rx="200" fill={u('rh')} />
      <Rect x="300" y="360" width="424" height="330" rx="140" fill={u('scr')} />
      <Ellipse cx="420" cy="400" rx="80" ry="22" fill="#fff" opacity={0.18} />
      {mood === 'sleepy' ? (
        <>
          <Path d="M392 520Q430 550 468 520M556 520Q594 550 632 520" fill="none" stroke="#7dfcff" strokeWidth={22} strokeLinecap="round" />
          <Path d="M486 612Q512 626 538 612" fill="none" stroke="#7dfcff" strokeWidth={18} strokeLinecap="round" />
          <Path d="M640 300h50l-50 50h50" fill="none" stroke="#a9b4cf" strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <Ellipse cx="430" cy="510" rx="64" ry="74" fill="#22c3ff" opacity={0.16} />
          <Ellipse cx="594" cy="510" rx="64" ry="74" fill="#22c3ff" opacity={0.16} />
          <Ellipse cx="430" cy="510" rx="40" ry={mood === 'cheer' ? 56 : 52} fill={u('glow')} />
          <Ellipse cx="594" cy="510" rx="40" ry={mood === 'cheer' ? 56 : 52} fill={u('glow')} />
          <Circle cx="418" cy="492" r="12" fill="#fff" opacity={0.9} />
          <Circle cx="582" cy="492" r="12" fill="#fff" opacity={0.9} />
          {mood === 'cheer' ? (
            <Path d="M448 594Q512 672 576 594Z" fill="#7dfcff" />
          ) : (
            <Path d="M462 600Q512 640 562 600" fill="none" stroke="#7dfcff" strokeWidth={22} strokeLinecap="round" />
          )}
        </>
      )}
      <Path d="M292 330Q300 280 370 266Q392 276 372 292Q320 300 312 336Q298 346 292 330Z" fill="#fff" opacity={0.75} />
      <Ellipse cx="350" cy="740" rx="40" ry="22" fill={u('cheek')} />
      <Ellipse cx="674" cy="740" rx="40" ry="22" fill={u('cheek')} />
    </Svg>
  );
}
