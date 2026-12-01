import { Ionicons } from '@expo/vector-icons';
import { ReactNode, useEffect, useRef, useState } from 'react';
import {
    BackHandler, Dimensions, Pressable, StyleProp, StyleSheet, Text,
    TouchableOpacity, View, ViewStyle,
} from 'react-native';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export type Rect = { x: number; y: number; w: number; h: number };
export type MenuAction = { icon: IconName; label: string; onPress: () => void; danger?: boolean };
type Spec = { rect: Rect; actions: MenuAction[]; preview: ReactNode };

const BUBBLE = 54;
const RADIUS = 66;
const PINK = '#F0457A';

/* ---------- Status menu (satu untuk seluruh aplikasi) ---------- */
let spec: Spec | null = null;
let hover = -1;
const openSubs = new Set<() => void>();
const hoverSubs = new Set<() => void>();
const emitOpen = () => { openSubs.forEach((f) => f()); hoverSubs.forEach((f) => f()); };
const emitHover = () => hoverSubs.forEach((f) => f());

function openMenu(s: Spec) {
  spec = s;
  hover = -1;
  emitOpen();
}

export function closeMenu() {
  spec = null;
  hover = -1;
  emitOpen();
}

function useTick(set: Set<() => void>) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const f = () => setTick((n) => n + 1);
    set.add(f);
    return () => { set.delete(f); };
  }, [set]);
}

// Dipakai ScrollView: scrollEnabled={!menuOpen} supaya geser jari tidak ikut menggulir layar
export function useMenuOpen() {
  useTick(openSubs);
  return spec !== null;
}

/* ---------- Posisi gelembung (dipakai untuk gambar dan deteksi jari) ---------- */
function layoutBubbles(rect: Rect, n: number) {
  const { width: W, height: H } = Dimensions.get('window');
  const onLeft = rect.x + rect.w / 2 < W / 2;
  const cx = onLeft ? rect.x + rect.w - 14 : rect.x + 14;
  const cy = rect.y + 14;
  const dir = onLeft ? 1 : -1;
  return Array.from({ length: n }, (_, i) => {
    const deg = n === 1 ? 70 : 150 + ((-40 - 150) * i) / (n - 1);
    const rad = (deg * Math.PI) / 180;
    const left = Math.min(Math.max(cx + dir * Math.cos(rad) * RADIUS - BUBBLE / 2, 8), W - BUBBLE - 8);
    const top = Math.min(Math.max(cy - Math.sin(rad) * RADIUS - BUBBLE / 2, 8), H - BUBBLE - 8);
    return { left, top };
  });
}

function moveFinger(x: number, y: number) {
  if (!spec) return;
  const pts = layoutBubbles(spec.rect, spec.actions.length);
  let found = -1;
  pts.forEach((p, i) => {
    if (Math.hypot(x - (p.left + BUBBLE / 2), y - (p.top + BUBBLE / 2)) <= BUBBLE / 2 + 12) found = i;
  });
  if (found !== hover) {
    hover = found;
    emitHover();
  }
}

function releaseFinger() {
  if (!spec || hover < 0) return; // lepas di luar gelembung: menu tetap terbuka
  const a = spec.actions[hover];
  closeMenu();
  setTimeout(a.onPress, 200);
}

/* ---------- Pembungkus kartu: tekan = buka, tekan lama = menu ---------- */
export function MenuCard({
  children, onPress, build, style,
}: {
  children: ReactNode;
  onPress: () => void;
  build: () => { actions: MenuAction[]; preview: ReactNode } | null;
  style?: StyleProp<ViewStyle>;
}) {
  const ref = useRef<View>(null);
  const active = useRef(false);

  const onLongPress = () => {
    const built = build();
    if (!built) return;
    ref.current?.measure((_x, _y, w, h, pageX, pageY) => {
      active.current = true;
      openMenu({ rect: { x: pageX, y: pageY, w, h }, ...built });
    });
  };

  const end = () => {
    if (!active.current) return;
    active.current = false;
    releaseFinger();
  };

  return (
    <View
      ref={ref}
      collapsable={false}
      style={style}
      onTouchMove={(e) => {
        if (active.current) moveFinger(e.nativeEvent.pageX, e.nativeEvent.pageY);
      }}
      onTouchEnd={end}
      onTouchCancel={end}
    >
      <TouchableOpacity activeOpacity={0.85} delayLongPress={350} onPress={onPress} onLongPress={onLongPress}>
        {children}
      </TouchableOpacity>
    </View>
  );
}

/* ---------- Tampilan menu: dipasang SEKALI di _layout.tsx ---------- */
export function ContextMenuHost() {
  useTick(hoverSubs);
  const isOpen = spec !== null;

  useEffect(() => {
    if (!isOpen) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeMenu();
      return true;
    });
    return () => sub.remove();
  }, [isOpen]);

  if (!spec) return null;

  const { height: H } = Dimensions.get('window');
  const { rect, actions, preview } = spec;
  const pts = layoutBubbles(rect, actions.length);
  const hovered = hover >= 0 ? actions[hover] : null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Pressable style={s.dim} onPress={closeMenu} />

      <View
        pointerEvents="none"
        style={{
          position: 'absolute', left: rect.x, top: rect.y, width: rect.w,
          transform: [{ rotate: '-2deg' }, { scale: 1.03 }],
        }}
      >
        {preview}
      </View>

      {hovered && (
        <Text
          pointerEvents="none"
          style={[s.label, { top: Math.min(rect.y + rect.h + 40, H - 140), color: hovered.danger ? PINK : '#fff' }]}
        >
          {hovered.label.toUpperCase()}
        </Text>
      )}

      {actions.map((a, i) => {
        const on = hover === i;
        return (
          <TouchableOpacity
            key={a.label}
            activeOpacity={0.8}
            style={[
              s.bubble,
              pts[i],
              on && { transform: [{ scale: 1.2 }], backgroundColor: a.danger ? PINK : '#FFD166' },
            ]}
            onPress={() => {
              closeMenu();
              setTimeout(a.onPress, 200);
            }}
          >
            <Ionicons name={a.icon} size={24} color={on && a.danger ? '#fff' : a.danger ? '#DC2626' : '#111'} />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  dim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.82)' },
  bubble: {
    position: 'absolute', width: BUBBLE, height: BUBBLE, borderRadius: BUBBLE / 2,
    backgroundColor: '#fff', borderWidth: 2.5, borderColor: '#111',
    alignItems: 'center', justifyContent: 'center',
  },
  label: {
    position: 'absolute', left: 20, right: 20, textAlign: 'center',
    fontSize: 40, fontWeight: '900', letterSpacing: 1,
  },
});