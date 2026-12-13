import { Component, computed, input } from '@angular/core';

import { money, numberFormat } from '../core/api';
import { ChartPoint } from '../core/models';

let gradientCounter = 0;

interface LineDot {
  x: number;
  y: number;
  label: string;
  value: number;
}

@Component({
  selector: 'app-line-chart',
  template: `
    <div class="chart-box">
      <svg class="chart-svg" viewBox="0 0 620 240" role="img" [attr.aria-label]="ariaLabel()">
        <defs>
          <linearGradient [attr.id]="gradientId" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" [attr.stop-color]="color()" stop-opacity="0.28" />
            <stop offset="100%" [attr.stop-color]="color()" stop-opacity="0.02" />
          </linearGradient>
        </defs>

        @for (tick of geometry().yTicks; track tick.y) {
          <line class="chart-grid-line" [attr.x1]="54" [attr.x2]="604" [attr.y1]="tick.y" [attr.y2]="tick.y" />
          <text class="chart-axis-label" [attr.x]="46" [attr.y]="tick.y + 3" text-anchor="end">{{ tick.label }}</text>
        }

        <path [attr.d]="geometry().area" [attr.fill]="'url(#' + gradientId + ')'" />

        <path
          [attr.d]="geometry().line"
          fill="none"
          [attr.stroke]="color()"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />

        @for (dot of geometry().dots; track dot.label) {
          <circle [attr.cx]="dot.x" [attr.cy]="dot.y" r="4" fill="#fff" [attr.stroke]="color()" stroke-width="2.5">
            <title>{{ dot.label }} : {{ format(dot.value) }}</title>
          </circle>
          <text class="chart-axis-label" [attr.x]="dot.x" [attr.y]="222" text-anchor="middle">{{ dot.label }}</text>
        }
      </svg>
    </div>
  `
})
export class LineChartComponent {
  readonly points = input<ChartPoint[]>([]);
  readonly color = input('#2563EB');
  readonly label = input('Évolution');
  readonly valueType = input<'money' | 'number'>('money');
  readonly gradientId = `line-grad-${++gradientCounter}`;

  readonly ariaLabel = computed(() => `${this.label()} sur ${this.points().length} périodes`);

  readonly geometry = computed(() => {
    const data = this.points();
    const width = 550;
    const left = 54;
    const top = 18;
    const bottom = 206;
    const max = Math.max(...data.map((point) => point.value), 1);
    const step = data.length > 1 ? width / (data.length - 1) : width;

    const dots: LineDot[] = data.map((point, index) => {
      const x = left + index * step;
      const y = bottom - (point.value / max) * (bottom - top);
      return { x, y, label: point.label, value: point.value };
    });

    const line = dots.map((dot, index) => `${index === 0 ? 'M' : 'L'}${dot.x.toFixed(1)},${dot.y.toFixed(1)}`).join(' ');
    const area = dots.length
      ? `${line} L${dots[dots.length - 1].x.toFixed(1)},${bottom} L${dots[0].x.toFixed(1)},${bottom} Z`
      : '';

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      y: bottom - ratio * (bottom - top),
      label: this.valueType() === 'money' ? money(max * ratio, true) : numberFormat(Math.round(max * ratio))
    }));

    return { dots, line, area, yTicks };
  });

  format(value: number): string {
    return this.valueType() === 'money' ? money(value) : numberFormat(value);
  }
}

@Component({
  selector: 'app-bar-chart',
  template: `
    <div class="chart-box">
      <svg class="chart-svg" viewBox="0 0 620 240" role="img" [attr.aria-label]="label()">
        @for (tick of geometry().yTicks; track tick.y) {
          <line class="chart-grid-line" [attr.x1]="54" [attr.x2]="604" [attr.y1]="tick.y" [attr.y2]="tick.y" />
          <text class="chart-axis-label" [attr.x]="46" [attr.y]="tick.y + 3" text-anchor="end">{{ tick.label }}</text>
        }
        @for (bar of geometry().bars; track bar.label) {
          <rect
            [attr.x]="bar.x"
            [attr.y]="bar.y"
            [attr.width]="bar.width"
            [attr.height]="bar.height"
            rx="7"
            [attr.fill]="color()"
            opacity="0.9"
          >
            <title>{{ bar.label }} : {{ bar.value }}</title>
          </rect>
          <text class="chart-value-label" [attr.x]="bar.x + bar.width / 2" [attr.y]="bar.y - 6" text-anchor="middle">{{ bar.value }}</text>
          <text class="chart-axis-label" [attr.x]="bar.x + bar.width / 2" [attr.y]="222" text-anchor="middle">{{ bar.label }}</text>
        }
      </svg>
    </div>
  `
})
export class BarChartComponent {
  readonly points = input<ChartPoint[]>([]);
  readonly color = input('#F59E0B');
  readonly label = input('Répartition');

  readonly geometry = computed(() => {
    const data = this.points();
    const left = 54;
    const right = 604;
    const top = 18;
    const bottom = 206;
    const max = Math.max(...data.map((point) => point.value), 1);
    const slot = data.length ? (right - left) / data.length : 0;
    const barWidth = Math.min(46, slot * 0.52);

    const bars = data.map((point, index) => {
      const height = (point.value / max) * (bottom - top);
      return {
        x: left + index * slot + (slot - barWidth) / 2,
        y: bottom - height,
        width: barWidth,
        height: Math.max(height, point.value > 0 ? 3 : 0),
        label: point.label,
        value: point.value
      };
    });

    const yTicks = [0, 0.5, 1].map((ratio) => ({
      y: bottom - ratio * (bottom - top),
      label: String(Math.round(max * ratio))
    }));

    return { bars, yTicks };
  });
}

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

@Component({
  selector: 'app-donut-chart',
  template: `
    <div class="donut-wrap">
      <svg viewBox="0 0 150 150" width="150" height="150" role="img" [attr.aria-label]="label()">
        <circle cx="75" cy="75" r="54" fill="none" stroke="#f1f5f9" stroke-width="16" />
        @for (segment of arcs(); track segment.label) {
          <circle
            cx="75"
            cy="75"
            r="54"
            fill="none"
            [attr.stroke]="segment.color"
            stroke-width="16"
            stroke-linecap="round"
            [attr.stroke-dasharray]="segment.dash"
            [attr.stroke-dashoffset]="segment.offset"
            transform="rotate(-90 75 75)"
          >
            <title>{{ segment.label }} : {{ segment.value }}</title>
          </circle>
        }
        <text class="donut-center" x="75" y="76" text-anchor="middle">{{ centerValue() }}</text>
        <text class="donut-center-label" x="75" y="92" text-anchor="middle">{{ centerLabel() }}</text>
      </svg>
      <div class="col" style="gap: 10px">
        @for (segment of arcs(); track segment.label) {
          <div class="flex small">
            <i style="width: 10px; height: 10px; border-radius: 3px; display: inline-block" [style.background]="segment.color"></i>
            <span class="muted">{{ segment.label }}</span>
            <strong class="text-primary">{{ segment.value }}</strong>
          </div>
        }
      </div>
    </div>
  `
})
export class DonutChartComponent {
  readonly segments = input<DonutSegment[]>([]);
  readonly centerValue = input('');
  readonly centerLabel = input('');
  readonly label = input('Répartition');

  readonly arcs = computed(() => {
    const total = this.segments().reduce((sum, segment) => sum + segment.value, 0) || 1;
    const circumference = 2 * Math.PI * 54;
    let offset = 0;
    return this.segments().map((segment) => {
      const length = (segment.value / total) * circumference;
      const arc = {
        label: segment.label,
        value: segment.value,
        color: segment.color,
        dash: `${length} ${circumference - length}`,
        offset: -offset
      };
      offset += length;
      return arc;
    });
  });
}
