import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { duration, modeLabel } from '../../core/format';
import { SessionMode, SessionResult } from '../../core/models';

type Filter = 'wrong' | 'all';

@Component({
  selector: 'app-result',
  imports: [RouterLink],
  template: `
    <div class="container narrow">
      @if (error()) {
        <div class="alert">{{ error() }}</div>
      }

      @if (result(); as r) {
        <a [routerLink]="['/materials', r.materialId]" class="back subtle">← {{ r.materialName }}</a>

        <section class="card summary">
          <div class="score" [class.ok]="r.scorePercent >= 80" [class.warn]="r.scorePercent >= 60 && r.scorePercent < 80" [class.bad]="r.scorePercent < 60">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="52" class="track" />
              <circle cx="60" cy="60" r="52" class="value" [attr.stroke-dasharray]="circumference" [attr.stroke-dashoffset]="circumference * (1 - r.scorePercent / 100)" />
            </svg>
            <span class="pct">{{ r.scorePercent }}%</span>
          </div>
          <div class="info">
            <span class="chip" [class.accent]="r.mode === 'REINFORCEMENT'" [class.warn]="r.mode === 'EXAM'">{{ title() }}</span>
            <h1>{{ headline() }}</h1>
            <p class="muted">
              {{ r.correct }} correctas de {{ r.total }}
              @if (r.total - r.answered > 0) {
                · {{ r.total - r.answered }} sin responder
              }
              · {{ time() }}
            </p>
            <div class="actions">
              @if (nextAction(); as a) {
                <button class="btn primary" (click)="start(a.mode)" [disabled]="starting()">{{ a.label }}</button>
              }
              @if (answeredWrong() > 0 && r.mode !== 'MISTAKES') {
                <button class="btn" (click)="start('MISTAKES', r.id)" [disabled]="starting()">
                  Repasar las {{ answeredWrong() }} falladas
                </button>
              }
              <a class="btn" [routerLink]="['/materials', r.materialId]">Ver progreso</a>
            </div>
          </div>
        </section>

        @if (r.mode === 'MISTAKES' && r.pendingMistakes === 0) {
          <div class="alert info unlocked">★ ¡Dominaste todas tus preguntas falladas! No te queda ninguna pendiente.</div>
        }
        @if (r.mode === 'REINFORCEMENT' && r.roundNumber === r.requiredRounds && r.examUnlocked) {
          <div class="alert info unlocked">★ ¡Completaste las {{ r.requiredRounds }} rondas de afianzamiento! El simulacro de evaluación ya está disponible.</div>
        }

        <section class="review">
          <div class="review-head">
            <h2>Repaso</h2>
            <div class="tabs" role="tablist">
              <button role="tab" [attr.aria-selected]="filter() === 'wrong'" [class.on]="filter() === 'wrong'" (click)="filter.set('wrong')">
                Falladas ({{ wrongCount() }})
              </button>
              <button role="tab" [attr.aria-selected]="filter() === 'all'" [class.on]="filter() === 'all'" (click)="filter.set('all')">
                Todas ({{ r.review.length }})
              </button>
            </div>
          </div>

          @if (items().length === 0) {
            <div class="card perfect">
              <strong>Sin errores en esta sesión.</strong>
              <p class="muted">Excelente, respondiste todo correctamente.</p>
            </div>
          }

          @for (it of items(); track it.questionId) {
            <article class="card item" [class.is-ok]="it.correct">
              <div class="item-head">
                <span class="subtle">#{{ it.number }}</span>
                @if (it.topic) {
                  <span class="chip">{{ it.topic }}</span>
                }
                <span class="spacer"></span>
                @if (it.correct) {
                  <span class="chip ok">Correcta</span>
                } @else if (it.unanswered) {
                  <span class="chip warn">Sin responder</span>
                } @else {
                  <span class="chip bad">Incorrecta</span>
                }
              </div>
              <p class="statement">{{ it.statement }}</p>
              @if (!it.correct && it.selectedOption) {
                <p class="ans wrong"><b>Tu respuesta:</b> {{ it.selectedOption }}</p>
              }
              <p class="ans right"><b>Respuesta correcta:</b> {{ it.correctOption }}</p>
              <p class="why"><b>¿Por qué?</b> {{ it.justification }}</p>
            </article>
          }
        </section>
      } @else if (!error()) {
        <div class="page-loading"><span class="spinner"></span></div>
      }
    </div>
  `,
  styles: `
    .narrow {
      max-width: 760px;
    }
    .back {
      display: inline-block;
      margin-bottom: 16px;
    }
    .alert {
      margin-bottom: 16px;
    }
    .summary {
      display: flex;
      gap: 28px;
      align-items: center;
      padding: 28px;
    }
    .score {
      position: relative;
      width: 132px;
      height: 132px;
      flex: none;
      --c: var(--accent);
      &.ok {
        --c: var(--ok);
      }
      &.warn {
        --c: var(--warn);
      }
      &.bad {
        --c: var(--bad);
      }
      svg {
        width: 100%;
        height: 100%;
        transform: rotate(-90deg);
      }
      circle {
        fill: none;
        stroke-width: 10;
      }
      .track {
        stroke: var(--surface-2);
      }
      .value {
        stroke: var(--c);
        stroke-linecap: round;
        transition: stroke-dashoffset 0.8s ease;
      }
      .pct {
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        font-size: 1.8rem;
        font-weight: 700;
        color: var(--c);
      }
    }
    .info {
      display: flex;
      flex-direction: column;
      gap: 8px;
      align-items: flex-start;
    }
    .actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-top: 8px;
    }
    .unlocked {
      margin-top: 16px;
      font-weight: 600;
    }
    .review {
      margin-top: 28px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .review-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .tabs {
      display: inline-flex;
      background: var(--surface-2);
      border-radius: var(--radius-sm);
      padding: 3px;
      button {
        all: unset;
        cursor: pointer;
        padding: 6px 12px;
        border-radius: 7px;
        font-size: 0.88rem;
        font-weight: 600;
        color: var(--text-2);
        &.on {
          background: var(--surface);
          color: var(--text);
          box-shadow: var(--shadow);
        }
        &:focus-visible {
          outline: 2px solid var(--accent);
        }
      }
    }
    .item {
      display: flex;
      flex-direction: column;
      gap: 8px;
      border-left: 4px solid var(--bad);
      &.is-ok {
        border-left-color: var(--ok);
      }
    }
    .item-head {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .spacer {
      flex: 1;
    }
    .statement {
      font-weight: 600;
    }
    .ans {
      font-size: 0.93rem;
      padding: 6px 10px;
      border-radius: 6px;
      &.wrong {
        background: var(--bad-soft);
      }
      &.right {
        background: var(--ok-soft);
      }
    }
    .why {
      font-size: 0.93rem;
      color: var(--text-2);
    }
    .perfect {
      text-align: center;
    }
    @media (max-width: 640px) {
      .summary {
        flex-direction: column;
        text-align: center;
        .info {
          align-items: center;
        }
        .actions {
          justify-content: center;
        }
      }
    }
  `,
})
export class ResultPage {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly result = signal<SessionResult | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly filter = signal<Filter>('wrong');
  protected readonly starting = signal(false);
  protected readonly circumference = 2 * Math.PI * 52;

  protected readonly title = computed(() => {
    const r = this.result();
    return r ? modeLabel(r.mode, r.roundNumber, r.requiredRounds) : '';
  });
  protected readonly time = computed(() => duration(this.result()?.durationSeconds ?? 0));
  protected readonly wrongCount = computed(() => this.result()?.review.filter((i) => !i.correct).length ?? 0);
  /** Falladas con respuesta (las no respondidas de un simulacro no se repasan desde aquí). */
  protected readonly answeredWrong = computed(
    () => this.result()?.review.filter((i) => !i.correct && !i.unanswered).length ?? 0,
  );
  protected readonly items = computed(() => {
    const r = this.result();
    if (!r) return [];
    return this.filter() === 'all' ? r.review : r.review.filter((i) => !i.correct);
  });

  protected readonly headline = computed(() => {
    const r = this.result();
    if (!r) return '';
    if (r.mode === 'MISTAKES') {
      if (r.correct === r.total) return '¡Acertaste todas tus falladas!';
      return `Recuperaste ${r.correct} de ${r.total}`;
    }
    if (r.mode === 'EXAM') {
      if (r.scorePercent >= 90) return '¡Estás listo para la evaluación!';
      if (r.scorePercent >= 70) return 'Buen resultado, repasa tus fallos';
      return 'Vale la pena otra ronda de práctica';
    }
    if (r.roundNumber !== null && r.roundNumber < r.requiredRounds) return `Ronda ${r.roundNumber} completada`;
    if (r.roundNumber === r.requiredRounds) return 'Afianzamiento completado';
    return 'Ronda de práctica completada';
  });

  protected readonly nextAction = computed<{ mode: SessionMode; label: string } | null>(() => {
    const r = this.result();
    if (!r) return null;
    if (r.mode === 'MISTAKES') {
      if (r.pendingMistakes === 0) return null;
      const n = r.pendingMistakes;
      return { mode: 'MISTAKES', label: `Repasar ${n === 1 ? 'la' : 'las ' + n} que sigue${n === 1 ? '' : 'n'} pendiente${n === 1 ? '' : 's'}` };
    }
    if (!r.examUnlocked) {
      const next = (r.roundNumber ?? 0) + 1;
      return { mode: 'REINFORCEMENT', label: `Comenzar ronda ${next}` };
    }
    if (r.mode === 'EXAM') return { mode: 'EXAM', label: 'Repetir simulacro' };
    return { mode: 'EXAM', label: 'Iniciar simulacro de evaluación' };
  });

  ngOnInit() {
    this.api.result(+this.id()).subscribe({
      next: (r) => {
        this.result.set(r);
        if (r.review.every((i) => i.correct)) this.filter.set('all');
      },
      error: (e) => this.error.set(errorMessage(e)),
    });
  }

  protected start(mode: SessionMode, fromSessionId?: number) {
    const r = this.result();
    if (!r) return;
    this.starting.set(true);
    this.api.startSession(r.materialId, mode, fromSessionId).subscribe({
      next: (s) => this.router.navigate(['/sessions', s.id]),
      error: (e) => {
        this.error.set(errorMessage(e));
        this.starting.set(false);
      },
    });
  }
}
