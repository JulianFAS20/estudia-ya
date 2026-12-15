import { Component, computed, ElementRef, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { modeLabel, OPTION_LETTERS } from '../../core/format';
import { OptionView, QuestionView, SessionView } from '../../core/models';

@Component({
  selector: 'app-session',
  imports: [RouterLink],
  host: { '(document:keydown)': 'onKey($event)' },
  template: `
    <div class="container session fit-screen" [class.solo]="isExam()">
      @if (error()) {
        <div class="alert">{{ error() }}</div>
      }

      @if (session(); as s) {
        <header class="head">
          <div class="top">
            <a [routerLink]="['/materials', s.materialId]" class="subtle back">← {{ s.materialName }}</a>
            <span class="stats subtle">
              Pregunta {{ index() + 1 }} de {{ s.questions.length }}
              @if (!isExam()) {
                · <span class="ok-text">✓ {{ correctCount() }}</span>
                · <span class="bad-text">✕ {{ answered() - correctCount() }}</span>
              } @else {
                · {{ answered() }} respondidas
              }
            </span>
            <span class="chip" [class.accent]="s.mode === 'REINFORCEMENT'" [class.warn]="isExam()" [class.bad]="s.mode === 'MISTAKES'">{{ title() }}</span>
          </div>
          <div class="progress" role="progressbar" [attr.aria-valuenow]="answered()" [attr.aria-valuemax]="s.total">
            <span [style.width.%]="(answered() / s.total) * 100"></span>
          </div>
        </header>

        @if (current(); as q) {
          <div class="stage" #stage>
            <article class="card question">
              @if (q.topic) {
                <span class="chip">{{ q.topic }}</span>
              }
              <h2 class="statement">{{ q.statement }}</h2>

              <div class="options" role="radiogroup" [attr.aria-label]="'Opciones de la pregunta ' + q.number">
                @for (o of q.options; track o.id; let i = $index) {
                  <button
                    class="option"
                    role="radio"
                    [attr.aria-checked]="q.answer?.selectedOptionId === o.id"
                    [class]="optionState(q, o)"
                    [disabled]="!!q.answer || pending()"
                    (click)="select(q, o)"
                  >
                    <span class="letter">{{ letters[i] }}</span>
                    <span class="text">{{ o.text }}</span>
                    @if (optionState(q, o) === 'option correct') {
                      <span class="mark" aria-label="Correcta">✓</span>
                    } @else if (optionState(q, o) === 'option wrong') {
                      <span class="mark" aria-label="Tu respuesta">✕</span>
                    }
                  </button>
                }
              </div>
            </article>

            @if (!isExam()) {
              <aside class="panel" aria-live="polite" #panel>
                @if (q.answer; as a) {
                  @if (a.correct) {
                    <div class="feedback ok">
                      <strong>¡Correcto!</strong>
                      <p><b>¿Por qué?</b> {{ a.justification }}</p>
                    </div>
                  } @else {
                    <div class="feedback bad" role="alert">
                      <strong>La respuesta era {{ correctLetter(q) }}: {{ correctText(q) }}</strong>
                      <p><b>¿Por qué?</b> {{ a.justification }}</p>
                    </div>
                  }
                } @else {
                  <div class="placeholder subtle">
                    <p>Elige una opción.</p>
                    <p>Si fallas, aquí verás la respuesta correcta y <b>por qué</b> lo es.</p>
                  </div>
                }
              </aside>
            }
          </div>

          <footer class="nav">
            <span class="hint subtle">Teclas 1–{{ q.options.length }} o A–{{ letters[q.options.length - 1] }} para responder · Enter para continuar</span>
            <span class="spacer"></span>
            @if (isExam() && !allAnswered()) {
              <button class="btn ghost" (click)="finishEarly()" [disabled]="finishing()">Terminar ahora</button>
            }
            @if (index() > 0 && isExam()) {
              <button class="btn" (click)="go(index() - 1)">Anterior</button>
            }
            @if (isLast()) {
              <button class="btn primary lg" (click)="finish()" [disabled]="!q.answer || finishing()">
                @if (finishing()) {
                  <span class="spinner"></span>
                }
                {{ finishLabel() }}
              </button>
            } @else {
              <button class="btn primary lg" (click)="next()" [disabled]="!q.answer">Siguiente →</button>
            }
          </footer>
        }
      } @else if (!error()) {
        <div class="page-loading"><span class="spinner"></span></div>
      }
    </div>
  `,
  styles: `
    /* La sesión ocupa exactamente la ventana: pregunta, opciones y botones siempre visibles. */
    .session {
      max-width: 1240px;
      height: calc(100dvh - 57px - 32px); /* barra superior (56 + borde) y padding de main */
      min-height: 420px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      &.solo {
        max-width: 860px;
      }
    }
    .head {
      display: flex;
      flex-direction: column;
      gap: 8px;
      flex: none;
    }
    .top {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      font-size: 0.9rem;
    }
    .back {
      margin-right: auto;
    }
    .ok-text {
      color: var(--ok);
      font-weight: 600;
    }
    .bad-text {
      color: var(--bad);
      font-weight: 600;
    }
    .alert {
      flex: none;
    }

    .stage {
      flex: 1;
      min-height: 0;
      display: grid;
      grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
      gap: 16px;
    }
    .solo .stage {
      grid-template-columns: minmax(0, 1fr);
    }
    .question {
      margin: 0;
      padding: 20px 22px;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 12px;
      overflow-y: auto;
    }
    .statement {
      font-size: 1.08rem;
      font-weight: 600;
      line-height: 1.45;
    }
    .options {
      display: flex;
      flex-direction: column;
      gap: 8px;
      width: 100%;
    }
    .option {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      width: 100%;
      text-align: left;
      font: inherit;
      font-size: 0.97rem;
      line-height: 1.4;
      color: var(--text);
      background: var(--surface);
      border: 1.5px solid var(--border);
      border-radius: var(--radius-sm);
      padding: 9px 12px;
      cursor: pointer;
      transition:
        border-color 0.12s,
        background 0.12s;
      &:hover:not(:disabled) {
        border-color: var(--accent);
        background: var(--accent-soft);
      }
      &:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 2px;
      }
      &:disabled {
        cursor: default;
      }
      .letter {
        flex: none;
        width: 26px;
        height: 26px;
        border-radius: 7px;
        display: grid;
        place-items: center;
        font-weight: 700;
        font-size: 0.82rem;
        background: var(--surface-2);
        color: var(--text-2);
      }
      .text {
        flex: 1;
        padding-top: 2px;
      }
      .mark {
        font-weight: 700;
        padding-top: 2px;
      }
      &.correct {
        border-color: var(--ok);
        background: var(--ok-soft);
        .letter {
          background: var(--ok);
          color: #fff;
        }
        .mark {
          color: var(--ok);
        }
      }
      &.wrong {
        border-color: var(--bad);
        background: var(--bad-soft);
        .letter {
          background: var(--bad);
          color: #fff;
        }
        .mark {
          color: var(--bad);
        }
      }
      &.selected {
        border-color: var(--accent);
        background: var(--accent-soft);
        .letter {
          background: var(--accent);
          color: var(--accent-text);
        }
      }
      &.dim {
        opacity: 0.55;
      }
    }

    .panel {
      min-height: 0;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
    }
    .placeholder {
      flex: 1;
      border: 1.5px dashed var(--border);
      border-radius: var(--radius);
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      gap: 6px;
      text-align: center;
      padding: 24px;
      font-size: 0.95rem;
    }
    .feedback {
      border-radius: var(--radius);
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      animation: appear 0.2s ease;
      line-height: 1.55;
      p {
        color: var(--text);
      }
      strong {
        font-size: 1.02rem;
      }
      &.ok {
        background: var(--ok-soft);
        border-left: 4px solid var(--ok);
        strong {
          color: var(--ok);
        }
      }
      &.bad {
        background: var(--bad-soft);
        border-left: 4px solid var(--bad);
        strong {
          color: var(--bad);
        }
      }
    }
    @keyframes appear {
      from {
        opacity: 0;
        transform: translateY(4px);
      }
    }

    .nav {
      flex: none;
      display: flex;
      gap: 10px;
      align-items: center;
    }
    .spacer {
      flex: 1;
    }
    .hint {
      font-size: 0.8rem;
    }

    /* Pantallas angostas: una columna; la explicación va bajo las opciones y solo esa zona se desplaza. */
    @media (max-width: 1000px) {
      .stage {
        display: flex;
        flex-direction: column;
        gap: 12px;
        overflow-y: auto;
      }
      .question {
        overflow: visible;
        flex: none;
      }
      .panel {
        overflow: visible;
        flex: none;
      }
      .placeholder {
        display: none;
      }
    }
    @media (max-width: 640px) {
      .question {
        padding: 16px;
      }
      .hint {
        display: none;
      }
    }
  `,
})
export class SessionPage {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly session = signal<SessionView | null>(null);
  protected readonly index = signal(0);
  protected readonly pending = signal(false);
  protected readonly finishing = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly letters = OPTION_LETTERS;
  private readonly stage = viewChild<ElementRef<HTMLElement>>('stage');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  protected readonly isExam = computed(() => this.session()?.mode === 'EXAM');
  protected readonly current = computed(() => this.session()?.questions[this.index()] ?? null);
  protected readonly answered = computed(() => this.session()?.questions.filter((q) => q.answer).length ?? 0);
  protected readonly correctCount = computed(() => this.session()?.questions.filter((q) => q.answer?.correct).length ?? 0);
  protected readonly allAnswered = computed(() => {
    const s = this.session();
    return !!s && this.answered() === s.questions.length;
  });
  protected readonly isLast = computed(() => {
    const s = this.session();
    return !!s && this.index() === s.questions.length - 1;
  });
  protected readonly finishLabel = computed(() => {
    const mode = this.session()?.mode;
    if (mode === 'EXAM') return 'Terminar evaluación';
    if (mode === 'MISTAKES') return 'Terminar repaso';
    return 'Terminar ronda';
  });
  protected readonly title = computed(() => {
    const s = this.session();
    return s ? modeLabel(s.mode, s.roundNumber, s.requiredRounds) : '';
  });

  ngOnInit() {
    this.api.session(+this.id()).subscribe({
      next: (s) => {
        if (s.finished) {
          this.router.navigate(['/sessions', s.id, 'result'], { replaceUrl: true });
          return;
        }
        this.session.set(s);
        const firstPending = s.questions.findIndex((q) => !q.answer);
        this.index.set(firstPending === -1 ? s.questions.length - 1 : firstPending);
      },
      error: (e) => this.error.set(errorMessage(e)),
    });
  }

  protected optionState(q: QuestionView, o: OptionView): string {
    const a = q.answer;
    if (!a) return '';
    if (this.isExam()) return a.selectedOptionId === o.id ? 'option selected' : 'option';
    if (o.id === a.correctOptionId) return 'option correct';
    if (o.id === a.selectedOptionId) return 'option wrong';
    return 'option dim';
  }

  protected correctLetter(q: QuestionView): string {
    return this.letters[q.options.findIndex((o) => o.id === q.answer?.correctOptionId)] ?? '';
  }

  protected correctText(q: QuestionView): string {
    return q.options.find((o) => o.id === q.answer?.correctOptionId)?.text ?? '';
  }

  protected select(q: QuestionView, o: OptionView) {
    const s = this.session();
    if (!s || q.answer || this.pending()) return;
    this.pending.set(true);
    this.error.set(null);
    this.api.answer(s.id, q.id, o.id).subscribe({
      next: (fb) => {
        this.session.update((cur) =>
          cur ? { ...cur, questions: cur.questions.map((x) => (x.id === q.id ? { ...x, answer: fb } : x)) } : cur,
        );
        this.pending.set(false);
        // En pantallas angostas la explicación queda bajo las opciones: la traemos a la vista.
        setTimeout(() => this.panel()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.pending.set(false);
      },
    });
  }

  protected go(i: number) {
    this.index.set(i);
    this.stage()?.nativeElement.scrollTo({ top: 0 });
  }

  protected next() {
    const s = this.session();
    if (!s || !this.current()?.answer) return;
    if (this.isLast()) {
      this.finish();
      return;
    }
    // En evaluación saltamos a la siguiente pendiente si se volvió atrás.
    let nextIdx = this.index() + 1;
    if (this.isExam()) {
      const pendingAfter = s.questions.findIndex((q, i) => i > this.index() && !q.answer);
      if (pendingAfter !== -1) nextIdx = pendingAfter;
    }
    this.go(nextIdx);
  }

  protected finishEarly() {
    const s = this.session();
    if (!s) return;
    const left = s.questions.length - this.answered();
    if (confirm(`Quedan ${left} preguntas sin responder y contarán como incorrectas. ¿Terminar la evaluación?`)) {
      this.finish();
    }
  }

  protected finish() {
    const s = this.session();
    if (!s || this.finishing()) return;
    if (!this.allAnswered() && !this.isExam()) {
      const first = s.questions.findIndex((q) => !q.answer);
      this.go(first);
      return;
    }
    this.finishing.set(true);
    this.api.finish(s.id).subscribe({
      next: () => this.router.navigate(['/sessions', s.id, 'result']),
      error: (e) => {
        this.error.set(errorMessage(e));
        this.finishing.set(false);
      },
    });
  }

  protected onKey(e: KeyboardEvent) {
    const q = this.current();
    if (!q || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;

    if (e.key === 'Enter' || e.key === 'ArrowRight') {
      if (q.answer) {
        e.preventDefault();
        this.next();
      }
      return;
    }
    let idx = -1;
    if (/^[1-9]$/.test(e.key)) idx = +e.key - 1;
    else if (/^[a-h]$/i.test(e.key)) idx = e.key.toLowerCase().charCodeAt(0) - 97;
    if (idx >= 0 && idx < q.options.length && !q.answer) {
      e.preventDefault();
      this.select(q, q.options[idx]);
    }
  }
}
