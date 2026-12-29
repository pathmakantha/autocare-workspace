import { useVehicles } from '@/hooks/useVehicles';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, ChevronRight, Download, FileDown, Plus, Trash2, Wallet } from 'lucide-react-native';
import { useAppSelector } from '@/redux/hooks';
import { useUi } from '@/hooks/useUi';
import { useTheme } from '@/hooks/useTheme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { space } from '@/design/tokens';
import { fmt } from '@/i18n/ui';
import { RootStackParamList } from '@/navigation/types';
import { useRefreshAccount } from '@/data/AccountDataContext';
import { errorMessage, useDataActions } from '@/data/useDataActions';
import { BREAKDOWN_ORDER, CostEntry, buildCostEntries, costCategoryLabel, inMonth, sum } from '@/domain/costs';
import { formatDate, formatMoney, formatMoneyCompact, formatMonthYear, monthNames } from '@/utils/format';
import { vehicleDisplayName } from '@/utils/vehicle';
import { canExport, downloadCsv, printReport, ReportRow } from '@/utils/exportReport';
import { Screen, TwoColumn } from '@/components/shell/Screen';
import { CostRow } from '@/components/vehicle/rows';
import { AppText } from '@/components/ui/AppText';
import { Button, IconButton } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { BarChart, DonutChart } from '@/components/ui/Charts';
import { ListGroup } from '@/components/ui/ListRow';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SelectField } from '@/components/ui/SelectField';
import { Sheet } from '@/components/ui/Sheet';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/Feedback';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/Toast';

type Nav = NativeStackNavigationProp<RootStackParamList>;
const ALL = 'ALL';

export default function ExpensesScreen() {
  const navigation = useNavigation<Nav>();
  const t = useUi();
  const { c } = useTheme();
  const toast = useToast();
  const confirm = useConfirm();
  const actions = useDataActions();
  const refresh = useRefreshAccount();
  const { isDesktop, isMobile } = useBreakpoint();
  const vehicles = useVehicles();
  const vehicleStatus = useAppSelector((s) => s.vehicles.status);
  const records = useAppSelector((s) => s.maintenance.records);
  const recordsStatus = useAppSelector((s) => s.maintenance.allStatus);
  const expenses = useAppSelector((s) => s.expenses.expenses);
  const expensesStatus = useAppSelector((s) => s.expenses.status);
  const fuelLogs = useAppSelector((s) => s.fuel.logs);
  const currency = useAppSelector((s) => s.settings.currency);

  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [vehicleFilter, setVehicleFilter] = useState<string>(ALL);
  const [selected, setSelected] = useState<CostEntry | null>(null);

  const entries = useMemo(() => {
    const all = buildCostEntries(records, expenses, fuelLogs, t);
    return vehicleFilter === ALL ? all : all.filter((e) => e.vehicleId === vehicleFilter);
  }, [records, expenses, fuelLogs, t, vehicleFilter]);

  const shift = (delta: number) =>
    setYm(({ y, m }) => {
      const d = new Date(y, m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  const isCurrentMonth = ym.y === now.getFullYear() && ym.m === now.getMonth();

  const monthEntries = entries.filter((e) => inMonth(e, ym.y, ym.m));
  const total = sum(monthEntries);
  const prev = new Date(ym.y, ym.m - 1, 1);
  const prevTotal = sum(entries.filter((e) => inMonth(e, prev.getFullYear(), prev.getMonth())));
  const change =
    prevTotal === 0 ? t.noPreviousMonth : total === prevTotal ? t.vsLastMonthSame : fmt(total < prevTotal ? t.vsLastMonthDown : t.vsLastMonthUp, { pct: Math.round((Math.abs(total - prevTotal) / prevTotal) * 100) });

  const months = monthNames(t);
  const trend = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(ym.y, ym.m - 5 + i, 1);
    return { label: months[d.getMonth()], value: sum(entries.filter((e) => inMonth(e, d.getFullYear(), d.getMonth()))) };
  });

  const breakdown = BREAKDOWN_ORDER.map((cat, i) => ({
    cat,
    value: sum(monthEntries.filter((e) => e.category === cat)),
    color: c.chart[i % c.chart.length],
  })).filter((b) => b.value > 0);

  const vehicleName = (id: string) => {
    const v = vehicles.find((x) => x.id === id);
    return v ? vehicleDisplayName(v) : '';
  };
  const vehicleOptions = [{ value: ALL, label: t.allVehicles }, ...vehicles.map((v) => ({ value: v.id, label: vehicleDisplayName(v), description: v.registrationNumber }))];

  const reportRows: ReportRow[] = monthEntries.map((e) => ({
    date: e.date,
    vehicle: vehicleName(e.vehicleId),
    category: costCategoryLabel(e.category, t),
    title: e.title,
    amount: e.amount,
  }));
  const headers = [t.date, t.vehicle, t.category, t.titleOptional.replace(/\s*\(.*\)$/, ''), fmt(t.amount, { currency })];
  const monthLabel = formatMonthYear(ym.y, ym.m, t);
  const exportCsv = () => {
    if (downloadCsv(`autocare-${ym.y}-${String(ym.m + 1).padStart(2, '0')}.csv`, headers, reportRows)) toast(t.exportReady);
  };
  const exportPdf = () => {
    printReport({
      title: `${t.expensesTitle} · ${monthLabel}`,
      subtitle: vehicleFilter === ALL ? t.allVehicles : vehicleName(vehicleFilter),
      headers,
      rows: reportRows,
      totalLabel: fmt(t.totalForMonth, { month: monthLabel }),
      total: formatMoney(total, currency),
      money: (n) => formatMoney(n, currency),
    });
  };

  const openEntry = (e: CostEntry) => {
    if (e.source === 'record') navigation.navigate('ServiceForm', { vehicleId: e.vehicleId, recordId: e.sourceId });
    else if (e.source === 'fuelLog') navigation.navigate('FuelPass');
    else setSelected(e);
  };
  const removeSelected = async () => {
    const e = selected;
    setSelected(null);
    if (!e) return;
    const ok = await confirm({ title: t.deleteExpenseTitle, body: t.deleteExpenseBody, confirmLabel: t.deleteConfirm, destructive: true });
    if (!ok) return;
    try {
      await actions.deleteExpense(e.vehicleId, e.sourceId);
      toast(t.expenseDeleted);
    } catch (err) {
      toast(errorMessage(err, t.errorBody), 'error');
    }
  };

  const addExpense = () => navigation.navigate('ExpenseForm', vehicleFilter !== ALL ? { vehicleId: vehicleFilter } : undefined);
  const loading = (vehicleStatus === 'loading' || recordsStatus === 'loading') && entries.length === 0;

  if (vehicleStatus === 'failed' && vehicles.length === 0) {
    return (
      <Screen title={t.expensesTitle}>
        <ErrorState onRetry={refresh} />
      </Screen>
    );
  }

  const summary = (
    <Card style={{ backgroundColor: c.heroEnd, borderColor: c.heroEnd }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon={ChevronLeft} label={t.previousMonth} tone="onHero" onPress={() => shift(-1)} />
        <AppText variant="label" color="onHero" accessibilityLiveRegion="polite">
          {monthLabel}
        </AppText>
        <IconButton icon={ChevronRight} label={t.nextMonth} tone="onHero" onPress={() => !isCurrentMonth && shift(1)} style={{ opacity: isCurrentMonth ? 0.35 : 1 }} />
      </View>
      <AppText variant="small" color="onHeroMuted" style={{ marginTop: space[4] }}>
        {isCurrentMonth ? t.totalThisMonth : fmt(t.totalForMonth, { month: monthLabel })}
      </AppText>
      <AppText variant="metricLg" color="onHero" tabular numberOfLines={2} adjustsFontSizeToFit>
        {formatMoney(total, currency)}
      </AppText>
      <AppText variant="small" color="onHeroMuted" style={{ marginTop: space[1] }}>
        {change}
      </AppText>
    </Card>
  );

  const trendCard = (
    <Card>
      <AppText variant="title" style={{ marginBottom: space[4] }}>
        {t.spendingTrend}
      </AppText>
      <BarChart
        data={trend}
        highlightIndex={5}
        accessibilityLabel={`${t.spendingTrend}: ${trend.map((d) => `${d.label} ${formatMoneyCompact(d.value, currency)}`).join(', ')}`}
        onSelect={(i) => shift(i - 5)}
      />
    </Card>
  );

  const breakdownCard = (
    <Card>
      <AppText variant="title" style={{ marginBottom: space[4] }}>
        {t.costBreakdown}
      </AppText>
      {breakdown.length === 0 ? (
        <AppText variant="small" color="textMuted">
          {t.noExpensesBody}
        </AppText>
      ) : (
        <View style={{ flexDirection: isMobile ? 'column' : 'row', alignItems: 'center', gap: space[5] }}>
          <DonutChart
            segments={breakdown.map((b) => ({ value: b.value, color: b.color }))}
            centerLabel={formatMoneyCompact(total, currency)}
            size={160}
            accessibilityLabel={`${t.costBreakdown}: ${breakdown.map((b) => `${costCategoryLabel(b.cat, t)} ${formatMoney(b.value, currency)}`).join(', ')}`}
          />
          <View style={{ flex: 1, alignSelf: 'stretch', gap: space[2] }}>
            {breakdown.map((b) => (
              <View key={b.cat} style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: b.color }} />
                <AppText variant="small" style={{ flex: 1 }} numberOfLines={1}>
                  {costCategoryLabel(b.cat, t)}
                </AppText>
                <AppText variant="small" weight="semibold" tabular>
                  {total > 0 ? Math.round((b.value / total) * 100) : 0}%
                </AppText>
              </View>
            ))}
          </View>
        </View>
      )}
    </Card>
  );

  const transactions = (
    <View>
      <SectionHeader title={t.transactions} flush />
      {loading ? (
        <ListSkeleton rows={4} />
      ) : monthEntries.length === 0 ? (
        <EmptyState compact icon={Wallet} title={t.noExpensesTitle} body={t.noExpensesBody} actionLabel={vehicles.length ? t.addExpense : undefined} onAction={vehicles.length ? addExpense : undefined} />
      ) : (
        <ListGroup>
          {monthEntries.map((e) => (
            <CostRow key={e.key} entry={e} t={t} currency={currency} vehicleName={vehicles.length > 1 ? vehicleName(e.vehicleId) : undefined} onPress={() => openEntry(e)} />
          ))}
        </ListGroup>
      )}
    </View>
  );

  const exportButtons = canExport && monthEntries.length > 0 && (
    <View style={{ flexDirection: isMobile ? 'column' : 'row', gap: space[3], flexWrap: isMobile ? 'nowrap' : 'wrap' }}>
      <Button label={t.exportCsv} icon={Download} variant="secondary" size="md" onPress={exportCsv} />
      <Button label={t.exportPdf} icon={FileDown} variant="secondary" size="md" onPress={exportPdf} />
    </View>
  );

  const filter = vehicles.length > 1 && (
    <SelectField label={t.filterBy} value={vehicleFilter} options={vehicleOptions} onChange={setVehicleFilter} />
  );

  return (
    <Screen
      title={t.expensesTitle}
      subtitle={t.expensesSub}
      crumbs={[t.personalGarage, t.expensesTitle]}
      onRefresh={refresh}
      actions={!isMobile && vehicles.length > 0 ? <Button label={t.addExpense} icon={Plus} size="md" onPress={addExpense} /> : undefined}
    >
      {expensesStatus === 'unavailable' && (
        <AppText variant="small" color="textMuted" style={{ marginBottom: space[3] }}>
          {t.featureUnavailableBody}
        </AppText>
      )}
      {isDesktop ? (
        <TwoColumn
          main={
            <View style={{ gap: space[5] }}>
              {trendCard}
              {transactions}
            </View>
          }
          aside={
            <View style={{ gap: space[5] }}>
              {summary}
              {filter}
              {breakdownCard}
              {exportButtons}
            </View>
          }
        />
      ) : (
        <View style={{ gap: space[5] }}>
          {summary}
          {filter}
          {trendCard}
          {breakdownCard}
          {transactions}
          {exportButtons}
          {isMobile && vehicles.length > 0 && <Button label={t.addExpense} icon={Plus} variant="secondary" onPress={addExpense} />}
        </View>
      )}

      <Sheet
        visible={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.title ?? ''}
        subtitle={selected ? [formatDate(selected.date, t, { year: true }), vehicleName(selected.vehicleId), formatMoney(selected.amount, currency)].filter(Boolean).join(' · ') : undefined}
        footer={<Button label={t.delete} icon={Trash2} variant="danger" onPress={removeSelected} fullWidth />}
      >
        {selected?.subtitle ? (
          <AppText variant="body" color="textMuted">
            {selected.subtitle}
          </AppText>
        ) : null}
      </Sheet>
    </Screen>
  );
}
