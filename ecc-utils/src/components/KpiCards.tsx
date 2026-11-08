import { AlertOctagon, CalendarClock, Coins, Percent, ShoppingBag, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import type { AnalysisResult } from '../../shared/types';
import { formatCurrency, formatNumber, formatPercent } from '../lib/format';
import { ConfidenceBadge } from './Badges';

export function KpiCards({
  result,
  locale,
  digits,
}: {
  result: AnalysisResult;
  locale: string;
  digits: 'latin' | 'arabic';
}) {
  const currency = result.scenario.currency;
  const netPositive = result.profit.net >= 0;
  const cards = [
    {
      key: 'revenue',
      label: 'الإيرادات المتوقعة',
      value: formatCurrency(result.revenue.total, currency, locale, digits),
      hint: `${formatCurrency(result.revenue.low, currency, locale, digits)} → ${formatCurrency(result.revenue.high, currency, locale, digits)}`,
      icon: Coins,
      tone: 'neutral',
      confidence: result.revenue.confidence,
    },
    {
      key: 'profit',
      label: 'صافي الربح',
      value: formatCurrency(result.profit.net, currency, locale, digits),
      hint: `هامش صافي ${formatPercent(result.profit.net_margin_pct, 1, locale)}`,
      icon: netPositive ? TrendingUp : TrendingDown,
      tone: netPositive ? 'good' : 'bad',
      confidence: result.profit.confidence,
    },
    {
      key: 'worst',
      label: 'أسوأ خسارة محتملة',
      value: formatCurrency(result.loss.worst_case_loss, currency, locale, digits),
      hint: 'السيناريو المتشائم',
      icon: AlertOctagon,
      tone: 'bad',
      confidence: result.confidence.overall,
    },
    {
      key: 'loss',
      label: 'احتمال الخسارة',
      value: formatPercent(result.loss.probability_of_loss * 100, 1, locale),
      hint: result.loss.probability_of_loss >= 0.5 ? 'أعلى من المتوسط' : 'دون المتوسط',
      icon: Percent,
      tone: result.loss.probability_of_loss >= 0.7 ? 'bad' : result.loss.probability_of_loss >= 0.4 ? 'warn' : 'good',
      confidence: result.confidence.overall,
    },
    {
      key: 'sell',
      label: 'احتمال البيع',
      value: formatPercent(result.sell_through.probability * 100, 1, locale),
      hint: `نسبة بيع المخزون ${formatPercent(result.sell_through.ratio * 100, 1, locale)}`,
      icon: ShoppingBag,
      tone: result.sell_through.probability >= 0.7 ? 'good' : result.sell_through.probability >= 0.42 ? 'warn' : 'bad',
      confidence: result.confidence.overall,
    },
    {
      key: 'breakeven',
      label: 'نقطة التعادل',
      value: result.break_even.months ? `${formatNumber(result.break_even.months, 0, locale)} شهرًا` : 'غير محسوبة',
      hint: result.break_even.units ? `${formatNumber(result.break_even.units, 0, locale)} وحدة` : 'هامش مساهمة غير كافٍ',
      icon: CalendarClock,
      tone: result.break_even.months && result.break_even.months <= 12 ? 'good' : 'warn',
      confidence: result.confidence.overall,
    },
  ];

  return (
    <div className="kpi-grid">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <article key={card.key} className={`kpi-card kpi-${card.tone}`}>
            <div className="kpi-top">
              <span className="kpi-icon"><Icon size={17} /></span>
              <ConfidenceBadge value={card.confidence} showLabel={false} />
            </div>
            <div className="kpi-label">{card.label}</div>
            <div className="kpi-value">{card.value}</div>
            <div className="kpi-hint">{card.hint}</div>
          </article>
        );
      })}
      <article className="kpi-card kpi-neutral kpi-runway">
        <div className="kpi-top">
          <span className="kpi-icon"><Wallet size={17} /></span>
          <ConfidenceBadge value={result.confidence.overall} showLabel={false} />
        </div>
        <div className="kpi-label">الرصيد النقدي النهائي</div>
        <div className="kpi-value">{formatCurrency(result.ending_cash, currency, locale, digits)}</div>
        <div className="kpi-hint">مدة تغطية النقد: {formatNumber(result.kpis.cash_runway_months, 0, locale)} شهرًا</div>
      </article>
    </div>
  );
}
