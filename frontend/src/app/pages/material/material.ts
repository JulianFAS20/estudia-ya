import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { modeLabel, OPTION_LETTERS } from '../../core/format';
import { BankQuestion, MaterialDetail, SessionMode } from '../../core/models';
import { FileDrop } from '../../shared/file-drop';

@Component({
  selector: 'app-material',
  imports: [RouterLink, DatePipe, FormsModule, FileDrop],
  template: `
    <div class="container">
      <a routerLink="/" class="back subtle">← Mis materiales</a>

      @if (error()) {
        <div class="alert">{{ error() }}</div>
      }

      @if (material(); as m) {
        <header class="head">
          <div>
            <h1>{{ m.name }}</h1>
            @if (m.description) {
              <p class="muted">{{ m.description }}</p>
            }
            <p class="subtle facts">
              {{ m.questionCount }} preguntas · {{ m.topics.length }} temas
              @if (m.sourceFiles.length) {
                · {{ m.sourceFiles.length }} documento{{ m.sourceFiles.length === 1 ? '' : 's' }}
              }
            </p>
          </div>
        </header>

        <!-- Recorrido: 3 rondas de afianzamiento y luego evaluación -->
        <section class="card journey">
          <ol class="steps">
            @for (r of rounds(); track r) {
              <li [class.done]="r <= m.progress.completedRounds" [class.current]="r === m.progress.completedRounds + 1">
                <span class="dot">{{ r <= m.progress.completedRounds ? '✓' : r }}</span>
                <span class="label">Ronda {{ r }}</span>
                <span class="subtle">Afianzamiento</span>
              </li>
            }
            <li class="exam" [class.done]="m.progress.bestExamScore !== null" [class.current]="m.progress.examUnlocked" [class.locked]="!m.progress.examUnlocked">
              <span class="dot">{{ m.progress.examUnlocked ? '★' : '🔒' }}</span>
              <span class="label">Evaluación</span>
              <span class="subtle">
                {{ m.progress.bestExamScore !== null ? 'Mejor: ' + m.progress.bestExamScore + '%' : 'Simulacro' }}
              </span>
            </li>
          </ol>

          <p class="explain muted">
            @if (!m.progress.examUnlocked) {
              En cada ronda verás <strong>todas</strong> las preguntas en un orden nuevo. Si fallas, te mostramos la
              respuesta correcta y <strong>por qué</strong> lo es. Completa {{ m.progress.requiredRounds }} rondas para
              desbloquear el simulacro de evaluación.
            } @else {
              Ya completaste el afianzamiento. El simulacro no muestra las respuestas hasta el final, como en la
              evaluación real. Puedes seguir haciendo rondas de práctica cuando quieras.
            }
          </p>

          <div class="cta">
            @if (m.activeSession; as a) {
              <button class="btn primary lg" (click)="resume(a.id)">
                Continuar {{ label(a.mode, a.roundNumber) }} · {{ a.answered }}/{{ a.total }}
              </button>
              <button class="btn" (click)="start(a.mode)" [disabled]="starting()">Reiniciar con un orden nuevo</button>
            } @else if (!m.progress.examUnlocked) {
              <button class="btn primary lg" (click)="start('REINFORCEMENT')" [disabled]="starting()">
                Comenzar ronda {{ m.progress.nextRoundNumber }}
              </button>
            } @else {
              <button class="btn primary lg" (click)="start('EXAM')" [disabled]="starting()">Iniciar simulacro de evaluación</button>
              <button class="btn" (click)="start('REINFORCEMENT')" [disabled]="starting()">Ronda extra de práctica</button>
            }
          </div>
        </section>

        <!-- Repaso enfocado: solo las preguntas falladas -->
        <section class="card mistakes">
          <div class="mistakes-info">
            <h2>Repasar mis falladas</h2>
            <p class="muted">
              @if (m.pendingMistakes > 0) {
                Tienes <strong>{{ m.pendingMistakes }}</strong> pregunta{{ m.pendingMistakes === 1 ? '' : 's' }} que fallaste la última
                vez que la{{ m.pendingMistakes === 1 ? '' : 's' }} respondiste. Repásalas solas, en un orden nuevo y con su
                justificación; cuando las aciertes salen de la lista. No cuenta como ronda.
              } @else {
                Aquí podrás repasar solo las preguntas que falles. Por ahora no tienes ninguna pendiente.
              }
            </p>
          </div>
          <div class="cta">
            @if (m.activeReview; as r) {
              <button class="btn primary" (click)="resume(r.id)">Continuar repaso · {{ r.answered }}/{{ r.total }}</button>
              @if (m.pendingMistakes > 0) {
                <button class="btn" (click)="start('MISTAKES')" [disabled]="starting()">Reiniciar repaso</button>
              }
            } @else if (m.pendingMistakes > 0) {
              <button class="btn primary" (click)="start('MISTAKES')" [disabled]="starting()">
                Repasar {{ m.pendingMistakes }} fallada{{ m.pendingMistakes === 1 ? '' : 's' }}
              </button>
            }
          </div>
        </section>

        <div class="cols">
          <section class="card">
            <h2>Para reforzar</h2>
            @if (m.weakQuestions.length === 0) {
              <p class="subtle top">Aquí aparecerán las preguntas en las que más te equivoques.</p>
            } @else {
              <ul class="weak">
                @for (w of m.weakQuestions; track w.id) {
                  <li>
                    <p>{{ w.statement }}</p>
                    <span class="chip bad">{{ w.failures }} de {{ w.attempts }} falladas</span>
                  </li>
                }
              </ul>
            }
          </section>

          <section class="card">
            <h2>Historial</h2>
            @if (m.history.length === 0) {
              <p class="subtle top">Todavía no has terminado ninguna ronda.</p>
            } @else {
              <ul class="history">
                @for (h of m.history; track h.id) {
                  <li>
                    <a [routerLink]="['/sessions', h.id, 'result']">
                      <span>
                        <strong>{{ label(h.mode, h.roundNumber) }}</strong>
                        <span class="subtle"> · {{ h.finishedAt | date: 'd MMM, HH:mm' }}</span>
                      </span>
                      <span class="chip" [class.ok]="h.scorePercent >= 80" [class.warn]="h.scorePercent >= 60 && h.scorePercent < 80" [class.bad]="h.scorePercent < 60">
                        {{ h.scorePercent }}%
                      </span>
                    </a>
                  </li>
                }
              </ul>
            }
          </section>
        </div>

        <section class="card bank">
          <button class="toggle" (click)="toggleBank()" [attr.aria-expanded]="bankOpen()">
            <h2>Banco de preguntas</h2>
            <span class="subtle">{{ bankOpen() ? 'Ocultar' : 'Ver todas con sus respuestas' }}</span>
          </button>
          @if (bankOpen()) {
            <div class="field search">
              <input type="search" placeholder="Buscar en las preguntas…" [ngModel]="query()" (ngModelChange)="query.set($event)" />
            </div>
            @if (!bank()) {
              <div class="page-loading"><span class="spinner"></span></div>
            } @else {
              <p class="subtle">{{ filteredBank().length }} de {{ bank()!.length }} preguntas</p>
              <ol class="questions">
                @for (q of filteredBank(); track q.id) {
                  <li>
                    @if (q.topic) {
                      <span class="chip">{{ q.topic }}</span>
                    }
                    <p class="statement">{{ q.statement }}</p>
                    <ul class="opts">
                      @for (o of q.options; track $index) {
                        <li [class.correct]="$index === q.correctIndex">
                          <b>{{ letters[$index] }}</b> {{ o }}
                        </li>
                      }
                    </ul>
                    <p class="why"><strong>Por qué:</strong> {{ q.justification }}</p>
                  </li>
                }
              </ol>
            }
          }
        </section>

        <section class="card manage">
          <h2>Agregar más documentos</h2>
          <p class="subtle">Las nuevas preguntas se suman a este material (se omiten las duplicadas).</p>
          <app-file-drop [(files)]="newFiles" [disabled]="uploading()" />
          <div class="row">
            <button class="btn" (click)="upload()" [disabled]="uploading() || newFiles().length === 0">
              @if (uploading()) {
                <span class="spinner"></span> Procesando…
              } @else {
                Agregar preguntas
              }
            </button>
            <span class="spacer"></span>
            <a class="btn ghost" [href]="exportUrl()" download>Exportar banco JSON</a>
            <button class="btn ghost danger" (click)="remove()">Eliminar material</button>
          </div>
        </section>
      } @else if (!error()) {
        <div class="page-loading"><span class="spinner"></span></div>
      }
    </div>
  `,
  styles: `
    .back {
      display: inline-block;
      margin-bottom: 16px;
    }
    .head {
      margin-bottom: 20px;
      p {
        margin-top: 6px;
      }
    }
    .facts {
      margin-top: 8px;
    }
    .card + .card,
    .cols,
    .cols + .card {
      margin-top: 16px;
    }
    .alert {
      margin-bottom: 16px;
    }
    .top {
      margin-top: 8px;
    }

    .steps {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      li {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 2px;
        &:not(:last-child)::after {
          content: '';
          position: absolute;
          top: 18px;
          left: calc(50% + 24px);
          right: calc(-50% + 24px);
          height: 2px;
          background: var(--border);
        }
        &.done:not(:last-child)::after {
          background: var(--accent);
        }
      }
      .dot {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        font-weight: 700;
        background: var(--surface-2);
        color: var(--text-3);
        border: 2px solid var(--border);
        margin-bottom: 4px;
      }
      .label {
        font-weight: 600;
        font-size: 0.92rem;
      }
      li.current .dot {
        border-color: var(--accent);
        color: var(--accent);
        background: var(--accent-soft);
      }
      li.done .dot {
        background: var(--accent);
        border-color: var(--accent);
        color: var(--accent-text);
      }
      li.exam.done .dot {
        background: var(--ok);
        border-color: var(--ok);
      }
      li.locked {
        opacity: 0.7;
      }
    }
    .explain {
      margin: 20px 0 16px;
      font-size: 0.95rem;
    }
    .cta {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }

    .mistakes {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
      border-left: 4px solid var(--bad);
      .mistakes-info {
        flex: 1 1 360px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      p {
        font-size: 0.95rem;
      }
    }
    .cols {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      > .card {
        margin: 0;
      }
    }
    .weak,
    .history {
      list-style: none;
      padding: 0;
      margin: 12px 0 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .weak li {
      display: flex;
      flex-direction: column;
      gap: 6px;
      align-items: flex-start;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--border);
      font-size: 0.92rem;
      &:last-child {
        border-bottom: none;
        padding-bottom: 0;
      }
    }
    .history a {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      color: inherit;
      padding: 8px 10px;
      margin: 0 -10px;
      border-radius: var(--radius-sm);
      font-size: 0.92rem;
      &:hover {
        background: var(--surface-2);
      }
    }

    .toggle {
      all: unset;
      cursor: pointer;
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      width: 100%;
      flex-wrap: wrap;
      &:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 4px;
        border-radius: 4px;
      }
    }
    .search {
      margin: 16px 0 8px;
    }
    .questions {
      padding-left: 22px;
      margin: 12px 0 0;
      display: flex;
      flex-direction: column;
      gap: 20px;
      > li {
        padding-left: 4px;
      }
    }
    .statement {
      font-weight: 600;
      margin: 6px 0 8px;
    }
    .opts {
      list-style: none;
      padding: 0;
      margin: 0 0 8px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 0.92rem;
      li {
        padding: 4px 8px;
        border-radius: 6px;
        color: var(--text-2);
      }
      li.correct {
        background: var(--ok-soft);
        color: var(--text);
      }
      b {
        margin-right: 6px;
        color: var(--text-3);
      }
    }
    .why {
      font-size: 0.9rem;
      color: var(--text-2);
    }

    .manage {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
    }
    .spacer {
      flex: 1;
    }

    @media (max-width: 720px) {
      .cols {
        grid-template-columns: 1fr;
      }
      .steps {
        .subtle {
          display: none;
        }
        li:not(:last-child)::after {
          left: calc(50% + 20px);
          right: calc(-50% + 20px);
        }
      }
      .cta .btn {
        width: 100%;
        white-space: normal;
      }
    }
  `,
})
export class MaterialPage {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly material = signal<MaterialDetail | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly starting = signal(false);
  protected readonly bankOpen = signal(false);
  protected readonly bank = signal<BankQuestion[] | null>(null);
  protected readonly query = signal('');
  protected readonly newFiles = signal<File[]>([]);
  protected readonly uploading = signal(false);
  protected readonly letters = OPTION_LETTERS;

  protected readonly rounds = computed(() => {
    const n = this.material()?.progress.requiredRounds ?? 3;
    return Array.from({ length: n }, (_, i) => i + 1);
  });

  protected readonly filteredBank = computed(() => {
    const q = this.normalize(this.query());
    const bank = this.bank() ?? [];
    if (!q) return bank;
    return bank.filter((b) => this.normalize(`${b.statement} ${b.topic ?? ''} ${b.options.join(' ')}`).includes(q));
  });

  ngOnInit() {
    this.load();
  }

  private load() {
    this.api.material(+this.id()).subscribe({
      next: (m) => this.material.set(m),
      error: (e) => this.error.set(errorMessage(e)),
    });
  }

  protected label(mode: SessionMode, round: number | null): string {
    return modeLabel(mode, round, this.material()?.progress.requiredRounds ?? 3).split(' · ')[0];
  }

  protected exportUrl(): string {
    return this.api.exportUrl(+this.id());
  }

  protected start(mode: SessionMode) {
    this.starting.set(true);
    this.error.set(null);
    this.api.startSession(+this.id(), mode).subscribe({
      next: (s) => this.router.navigate(['/sessions', s.id]),
      error: (e) => {
        this.error.set(errorMessage(e));
        this.starting.set(false);
      },
    });
  }

  protected resume(sessionId: number) {
    this.router.navigate(['/sessions', sessionId]);
  }

  protected toggleBank() {
    this.bankOpen.update((v) => !v);
    if (this.bankOpen() && !this.bank()) {
      this.api.questions(+this.id()).subscribe({
        next: (b) => this.bank.set(b),
        error: (e) => this.error.set(errorMessage(e)),
      });
    }
  }

  protected upload() {
    this.uploading.set(true);
    this.error.set(null);
    this.api.addDocuments(+this.id(), this.newFiles()).subscribe({
      next: (m) => {
        this.material.set(m);
        this.newFiles.set([]);
        this.bank.set(null);
        this.bankOpen.set(false);
        this.uploading.set(false);
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.uploading.set(false);
      },
    });
  }

  protected remove() {
    const m = this.material();
    if (!m || !confirm(`¿Eliminar "${m.name}" con todas sus preguntas y tu progreso? Esta acción no se puede deshacer.`)) return;
    this.api.deleteMaterial(m.id).subscribe({
      next: () => this.router.navigate(['/']),
      error: (e) => this.error.set(errorMessage(e)),
    });
  }

  private normalize(s: string): string {
    return s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .trim();
  }
}
