import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService, errorMessage } from '../../core/api.service';
import { FileDrop } from '../../shared/file-drop';

@Component({
  selector: 'app-new-material',
  imports: [FormsModule, RouterLink, FileDrop],
  template: `
    <div class="container narrow">
      <a routerLink="/" class="back subtle">← Volver</a>
      <h1>Nuevo material de estudio</h1>
      <p class="muted lead">
        Sube tus documentos y se construirá el banco de preguntas, cada una con la justificación de su respuesta.
      </p>

      @if (aiEnabled() === false && needsAi()) {
        <div class="alert info">
          La generación automática con IA no está configurada en el servidor (falta <code>ANTHROPIC_API_KEY</code>).
          Por ahora puedes subir un <strong>banco de preguntas en JSON</strong>; los PDF, Word o PowerPoint necesitan la IA
          para convertirse en preguntas.
        </div>
      }

      <form class="card form" (ngSubmit)="submit()">
        <div class="field">
          <label for="name">Nombre</label>
          <input id="name" name="name" [(ngModel)]="name" required maxlength="200" placeholder="Ej. Desarrollo Seguro 2026" [disabled]="saving()" />
        </div>
        <div class="field">
          <label for="desc">Descripción <span class="subtle">(opcional)</span></label>
          <textarea id="desc" name="desc" [(ngModel)]="description" maxlength="2000" [disabled]="saving()"></textarea>
        </div>
        <div class="field">
          <label>Documentos</label>
          <app-file-drop [(files)]="files" [disabled]="saving()" />
        </div>

        @if (error()) {
          <div class="alert">{{ error() }}</div>
        }

        <div class="actions">
          @if (saving()) {
            <span class="subtle working">
              <span class="spinner"></span>
              {{ needsAi() ? 'Leyendo tus documentos y generando preguntas… puede tardar unos minutos.' : 'Importando preguntas…' }}
            </span>
          }
          <button class="btn primary lg" type="submit" [disabled]="!canSubmit()">Crear material</button>
        </div>
      </form>

      <details class="format">
        <summary>¿Cómo es el formato JSON de un banco de preguntas?</summary>
        <pre>{{ sample }}</pre>
      </details>
    </div>
  `,
  styles: `
    .narrow {
      max-width: 680px;
    }
    .back {
      display: inline-block;
      margin-bottom: 16px;
    }
    .lead {
      margin: 8px 0 20px;
    }
    .alert.info {
      margin-bottom: 16px;
    }
    .form {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .actions {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 16px;
      flex-wrap: wrap;
    }
    .working {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      flex: 1;
    }
    .format {
      margin-top: 20px;
      summary {
        cursor: pointer;
        color: var(--text-2);
        font-weight: 500;
      }
      pre {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius-sm);
        padding: 14px;
        overflow-x: auto;
        font-size: 0.82rem;
      }
    }
  `,
})
export class NewMaterialPage {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  protected name = '';
  protected description = '';
  protected readonly files = signal<File[]>([]);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly aiEnabled = signal<boolean | null>(null);

  protected readonly needsAi = computed(() => this.files().some((f) => !f.name.toLowerCase().endsWith('.json')));
  protected readonly canSubmit = computed(() => !this.saving() && this.files().length > 0);

  protected readonly sample = JSON.stringify(
    {
      name: 'Nombre del material',
      description: 'Opcional',
      questions: [
        {
          topic: 'Tema',
          statement: '¿Enunciado de la pregunta?',
          options: ['Opción A', 'Opción B', 'Opción C', 'Opción D'],
          correctIndex: 1,
          justification: 'Por qué la opción B es la correcta y por qué las demás no.',
        },
      ],
    },
    null,
    2,
  );

  constructor() {
    this.api.config().subscribe({ next: (c) => this.aiEnabled.set(c.aiEnabled), error: () => this.aiEnabled.set(null) });
  }

  protected submit() {
    if (!this.canSubmit()) return;
    const name = this.name.trim() || this.files()[0].name.replace(/\.[^.]+$/, '');
    this.saving.set(true);
    this.error.set(null);
    this.api.createMaterial(name, this.description.trim(), this.files()).subscribe({
      next: (m) => this.router.navigate(['/materials', m.id]),
      error: (e) => {
        this.error.set(errorMessage(e));
        this.saving.set(false);
      },
    });
  }
}
