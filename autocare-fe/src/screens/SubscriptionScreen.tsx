import React from 'react';
import { Pressable, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { Plan, PLAN_LIMITS, setPlan } from '@/redux/slices/settingsSlice';
import { useTheme } from '@/hooks/useTheme';
import { useTranslation } from '@/hooks/useTranslation';
import { useUi } from '@/hooks/useUi';
import { radius, space } from '@/design/tokens';
import { Screen } from '@/components/shell/Screen';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { HeroSurface } from '@/components/ui/HeroSurface';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useToast } from '@/components/ui/Toast';
import { focusRing, InteractionState, webCursor } from '@/components/ui/interaction';

export default function SubscriptionScreen() {
  const dispatch = useAppDispatch();
  const { c } = useTheme();
  const t = useTranslation();
  const ui = useUi();
  const toast = useToast();
  const plan = useAppSelector((s) => s.settings.plan);
  const vehicleCount = useAppSelector((s) => s.vehicles.vehicles.length);

  const plans: { key: Plan; name: string; desc: string; price: string; priceNote: string }[] = [
    // Paid plans have no price yet: say so rather than show a made-up one.
    { key: 'free', name: t.planFree, desc: t.freeDesc, price: t.planFree, priceNote: t.forever },
    { key: 'family', name: t.planFamily, desc: t.familyDesc, price: t.priceSoon, priceNote: '' },
    { key: 'business', name: t.planBusiness, desc: t.businessDesc, price: t.priceSoon, priceNote: '' },
  ];
  const current = plans.find((p) => p.key === plan) || plans[0];
  const limit = PLAN_LIMITS[plan];

  const choose = (key: Plan) => {
    if (key === plan) return;
    dispatch(setPlan(key));
    toast(t.planChanged);
  };

  return (
    <Screen back narrow title={t.subscription} crumbs={[ui.profileTitle, t.subscription]}>
      <HeroSurface style={{ padding: space[5], borderRadius: radius.card, gap: space[2] }}>
        <AppText variant="overline" color={c.onHeroMuted}>
          {t.currentPlan.toUpperCase()}
        </AppText>
        <AppText variant="h2" color={c.onHero}>
          {current.name}
        </AppText>
        <AppText variant="small" color={c.onHeroMuted}>
          {current.desc}
        </AppText>
        <AppText variant="label" color={c.onHero} style={{ marginTop: space[2] }} tabular>
          {`${vehicleCount} / ${limit === Infinity ? '∞' : limit} ${t.vehiclesUsed}`}
        </AppText>
        {limit !== Infinity && <ProgressBar value={Math.min(100, (vehicleCount / limit) * 100)} color={c.onHero} trackColor="rgba(255,255,255,0.22)" label={t.vehiclesUsed} />}
      </HeroSurface>

      <View style={{ gap: space[3], marginTop: space[5] }} accessibilityRole="radiogroup">
        {plans.map((p) => {
          const isCurrent = p.key === plan;
          return (
            <Pressable
              key={p.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: isCurrent }}
              accessibilityLabel={`${p.name}, ${p.price} ${p.priceNote}`}
              onPress={() => choose(p.key)}
              style={(s) => {
                const st = s as InteractionState;
                return [
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space[4],
                    padding: space[4],
                    borderRadius: radius.card,
                    borderWidth: isCurrent ? 2 : 1,
                    borderColor: isCurrent ? c.accent : c.border,
                    backgroundColor: st.hovered || st.pressed ? c.surfacePressed : c.surface,
                  },
                  focusRing(st, c),
                  webCursor(),
                ];
              }}
            >
              <View style={{ flex: 1, minWidth: 0, gap: space[1] }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
                  <AppText variant="title">{p.name}</AppText>
                  {isCurrent && <Badge label={t.currentLabel} tone="info" />}
                </View>
                <AppText variant="small" color="textMuted">
                  {p.desc}
                </AppText>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <AppText variant="title" color="accent" tabular>
                  {p.price}
                </AppText>
                <AppText variant="caption" color="textMuted">
                  {p.priceNote}
                </AppText>
              </View>
              {isCurrent && <Check size={20} color={c.accent} />}
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
