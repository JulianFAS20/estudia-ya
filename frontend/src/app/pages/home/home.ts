import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { MaterialSummary } from '../../core/models';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  template: `
    <div class="container">
      <section class="intro">
        <div>
          <h1>Tus materiales de estudio</h1>
          <p class="muted">
            Sube tus documentos, afianza con {{ rounds }} rondas en las que aprendes de cada error, y luego mide tu
            preparación con un simulacro de evaluación. El orden de las preguntas cambia siempre.
          </p>
        </div>
        <a class="btn primary lg" routerLink="/materials/new">+ Nuevo material</a>
      </section>

      @if (error()) {
        <div class="alert">{{ error() }}</div>
      }

      @if (loading()) {
        <div class="page-loading"><span class="spinner"></span></div>
      } @else if (materials().length === 0 && !error()) {
        <div class="card empty">
          <h2>Aún no tienes materiales</h2>
          <p class="muted">Empieza subiendo un temario, unas diapositivas o tu listado de posibles preguntas.</p>
          <a class="btn primary" routerLink="/materials/new">Subir documentos</a>
        </div>
      } @else {
        <div class="grid">
          @for (m of materials(); track m.id) {
            <a class="card material" [routerLink]="['/materials', m.id]">
              <div class="head">
                <h2>{{ m.name }}</h2>
                @if (m.examUnlocked) {
                  <span class="chip ok">Evaluación desbloqueada</span>
                } @else {
                  <span class="chip accent">Ronda {{ m.completedRounds + 1 }} de {{ m.requiredRounds }}</span>
                }
              </div>
              @if (m.description) {
                <p class="muted desc">{{ m.description }}</p>
              }
              <div class="rounds" aria-label="Progreso de rondas">
                @for (r of steps(m.requiredRounds); track r) {
                  <span [class.done]="r <= m.completedRounds"></span>
                }
                <span class="exam" [class.done]="m.bestExamScore !== null"></span>
              </div>
              <div class="meta subtle">
                <span>{{ m.questionCount }} preguntas</span>
                @if (m.bestExamScore !== null) {
                  <span>Mejor evaluación: {{ m.bestExamScore }}%</span>
                }
              </div>
            </a>
          }
        </div>
      }
    </div>
  `,
  styles: `
    .intro {
      display: flex;
      gap: 24px;
      align-items: flex-end;
      justify-content: space-between;
      margin-bottom: 28px;
      p {
        margin-top: 8px;
        max-width: 560px;
      }
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 16px;
    }
    .material {
      display: flex;
      flex-direction: column;
      gap: 12px;
      color: inherit;
      transition:
        border-color 0.15s,
        transform 0.15s;
      &:hover {
        border-color: var(--accent);
        transform: translateY(-2px);
      }
    }
    .head {
      display: flex;
      flex-direction: column;
      gap: 8px;
      align-items: flex-start;
    }
    .desc {
      font-size: 0.92rem;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .rounds {
      display: flex;
      gap: 6px;
      span {
        flex: 1;
        height: 6px;
        border-radius: 999px;
        background: var(--surface-2);
        &.done {
          background: var(--accent);
        }
        &.exam.done {
          background: var(--ok);
        }
      }
    }
    .meta {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }
    .empty {
      text-align: center;
      padding: 48px 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      align-items: center;
    }
    @media (max-width: 640px) {
      .intro {
        flex-direction: column;
        align-items: stretch;
      }
    }
  `,
})
export class HomePage {
  private readonly api = inject(ApiService);
  protected readonly materials = signal<MaterialSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected rounds = 3;

  constructor() {
    this.api.materials().subscribe({
      next: (m) => {
        this.materials.set(m);
        if (m.length) this.rounds = m[0].requiredRounds;
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(errorMessage(e));
        this.loading.set(false);
      },
    });
  }

  protected steps(n: number): number[] {
    return Array.from({ length: n }, (_, i) => i + 1);
  }
}
